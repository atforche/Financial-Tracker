using System.Globalization;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.OpenApi;
using Models;
using Rest.Authentication;
using Serilog;

WebApplicationBuilder builder = WebApplication.CreateBuilder(args);
bool shouldLaunchAPI = Rest.EnvironmentManager.ShouldLaunchAPI();
bool isTesting = builder.Environment.IsEnvironment("Testing");
_ = builder.Services.AddHttpContextAccessor();
_ = builder.Services.AddHealthChecks()
    .AddCheck<Rest.Health.DatabaseHealthCheck>("database", tags: ["ready"]);
// Requests carry the hub's access tokens for this app.
Shared.Authentication.ServiceManager.Register(builder.Services, "finance");
_ = builder.Services.AddAuthorization(options =>
{
    Shared.Authentication.HubAuthorizationPolicies.AddRolePolicy(
        options, UserAuthorizationPolicies.ActiveUser, FinanceRoles.Standard, FinanceRoles.ReadOnly);
    // Every endpoint without its own policy admits reads for every role, and changes for the standard role.
    options.FallbackPolicy = new Microsoft.AspNetCore.Authorization.AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .AddRequirements(new ApplicationAccessRequirement())
        .Build();
});
// Each user's requests per minute. Tests that make many requests raise these rather than spreading them across users.
int readPermitLimit = ReadPermitLimit("RATE_LIMIT_READS_PER_MINUTE", 300);
int previewPermitLimit = ReadPermitLimit("RATE_LIMIT_PREVIEWS_PER_MINUTE", 60);
int writePermitLimit = ReadPermitLimit("RATE_LIMIT_WRITES_PER_MINUTE", 30);
_ = builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
    {
        bool isReadRequest = HttpMethods.IsGet(context.Request.Method)
            || HttpMethods.IsHead(context.Request.Method)
            || HttpMethods.IsOptions(context.Request.Method);
        // Previews never persist anything, so they get their own budget rather than consuming the one that
        // real saves need. They briefly write and roll back, so that budget is lower than the read budget.
        int permitLimit = isReadRequest ? readPermitLimit : IsTransactionPreviewRequest(context.Request) ? previewPermitLimit : writePermitLimit;
        string subject = context.User.FindFirst("sub")?.Value
            ?? context.Connection.RemoteIpAddress?.ToString()
            ?? "unknown";

        return RateLimitPartition.GetFixedWindowLimiter(
            $"{subject}:{permitLimit}",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = permitLimit,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });
});

// Configure the JSON serializer to serialize enums as their string values
_ = builder.Services.AddControllers().AddJsonOptions(options =>
{
    options.JsonSerializerOptions.Converters.Add(new DateOnlyJsonConverter());
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

Rest.EnvironmentManager? environmentManager = shouldLaunchAPI ? new(builder.Configuration) : null;
if (shouldLaunchAPI || isTesting)
{
    // Register needed DI services
    Data.ServiceManager.Register(builder.Services);
    Domain.ServiceManager.Register(builder.Services);
    Rest.ServiceManager.Register(builder.Services);

    if (environmentManager != null)
    {
        _ = builder.Services.AddSingleton(environmentManager);

        // Configure CORS to allow requests from select origins
        _ = builder.Services.AddCors(options =>
        {
            options.AddDefaultPolicy(
                policy =>
                {
                    _ = policy.WithOrigins(environmentManager.FrontendOrigin)
                        .AllowAnyHeader()
                        .AllowAnyMethod();
                });
        });

        // Configure logging
        _ = builder.Host.UseSerilog((context, configuration) =>
        {
            _ = configuration.ReadFrom.Configuration(context.Configuration)
                .WriteTo.Console(formatProvider: CultureInfo.InvariantCulture)
                .WriteTo.File(environmentManager.LogDirectory + "/api-log-.log",
                    rollingInterval: RollingInterval.Day,
                    formatProvider: CultureInfo.InvariantCulture);
        });
    }
    else
    {
        _ = builder.Services.AddCors();
    }
}

// Configure OpenAPI document generation
builder.Services.AddOpenApi(options =>
{
    // Manually add the FundAmountModel schema to the OpenAPI document since it's not directly used as a request or response model
    _ = options.AddDocumentTransformer((document, context, cancellationToken) =>
    {
        document.Components?.Schemas?.Add("FundAmountModel", new OpenApiSchema
        {
            Type = JsonSchemaType.Object,
            Properties = new Dictionary<string, IOpenApiSchema>
            {
                ["fundId"] = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" },
                ["fundName"] = new OpenApiSchema { Type = JsonSchemaType.String },
                ["amount"] = new OpenApiSchema { Type = JsonSchemaType.Number, Format = "decimal" }
            },
            Required = new HashSet<string> { "fundId", "fundName", "amount" }
        });
        return Task.CompletedTask;
    });
});
builder.Services.Configure<Microsoft.AspNetCore.Http.Json.JsonOptions>(options =>
{
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
    options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict;
});

WebApplication app = builder.Build();
if (app.Environment.IsDevelopment())
{
    // Enable the Swagger UI
    _ = app.MapOpenApi();
    _ = app.UseSwaggerUI(options => options.SwaggerEndpoint("/openapi/v1.json", "Financial Tracker API"));
}
if (shouldLaunchAPI)
{
    // The backend is reachable only through Caddy, which supplies these headers.
    // Clearing the defaults permits Caddy's dynamically assigned Compose address.
    ForwardedHeadersOptions forwardedHeadersOptions = new()
    {
        ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto,
        ForwardLimit = 1
    };
    forwardedHeadersOptions.KnownIPNetworks.Clear();
    forwardedHeadersOptions.KnownProxies.Clear();
    _ = app.UseForwardedHeaders(forwardedHeadersOptions);
}
app.UseHttpsRedirection();
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();
app.UseCors();
_ = app.MapHealthChecks("/health/live", new HealthCheckOptions
{
    Predicate = _ => false
}).AllowAnonymous();
_ = app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = registration => registration.Tags.Contains("ready")
}).AllowAnonymous();
app.MapControllers();

if (shouldLaunchAPI)
{
    // Validate the database settings before accepting requests.
    _ = app.Services.GetRequiredService<Data.EnvironmentManager>();

    app.Run();
}
else if (isTesting)
{
    app.Run();
}

// Determines whether the request previews a Transaction change: POST /transactions/preview,
// /transactions/{id}/preview, or /transactions/{id}/post/preview.
static bool IsTransactionPreviewRequest(HttpRequest request)
{
    if (!HttpMethods.IsPost(request.Method))
    {
        return false;
    }
    string[] segments = (request.Path.Value ?? "").Split('/', StringSplitOptions.RemoveEmptyEntries);
    return segments switch
    {
        ["transactions", "preview"] => true,
        ["transactions", var id, "preview"] => Guid.TryParse(id, out _),
        ["transactions", var id, "post", "preview"] => Guid.TryParse(id, out _),
        _ => false,
    };
}

// Reads a per-minute rate limit from an environment variable, or uses the default when it is not set.
static int ReadPermitLimit(string variable, int defaultLimit)
{
    string? value = Environment.GetEnvironmentVariable(variable);
    if (string.IsNullOrWhiteSpace(value))
    {
        return defaultLimit;
    }
    return int.TryParse(value, CultureInfo.InvariantCulture, out int limit) && limit > 0
        ? limit
        : throw new InvalidOperationException($"{variable} must be a positive whole number.");
}
