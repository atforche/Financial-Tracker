using System.Globalization;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Serilog;

WebApplicationBuilder builder = WebApplication.CreateBuilder(args);
bool shouldLaunchAPI = Rest.EnvironmentManager.ShouldLaunchAPI();
bool isTesting = builder.Environment.IsEnvironment("Testing");
Rest.EnvironmentManager environmentManager = new(builder.Configuration);
if (environmentManager.UsesDevelopmentAuthentication && !builder.Environment.IsDevelopment() && !isTesting)
{
    throw new InvalidOperationException("AUTH_MODE=development is allowed only when ASPNETCORE_ENVIRONMENT is Development.");
}

// OpenIddict's dispatcher writes each request it receives at Information level, and it redacts codes, tokens, and client
// secrets but not the PKCE code verifier. Keeping it to warnings keeps every secret out of the logs.
const string openIddictDispatcher = "OpenIddict.Server.OpenIddictServerDispatcher";
_ = builder.Logging.AddFilter(openIddictDispatcher, LogLevel.Warning);

_ = builder.Services.AddHttpContextAccessor();
_ = builder.Services.AddHealthChecks()
    .AddCheck<Rest.Health.DatabaseHealthCheck>("database", tags: ["ready"]);

// Configure the JSON serializer to serialize enums as their string values
_ = builder.Services.AddControllers().AddJsonOptions(options =>
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// Register needed DI services
Data.ServiceManager.Register(builder.Services);
Domain.ServiceManager.Register(builder.Services);
Rest.ServiceManager.Register(builder.Services, builder.Configuration, environmentManager);

if (shouldLaunchAPI && environmentManager.LogDirectory != null)
{
    // Configure logging
    _ = builder.Host.UseSerilog((context, configuration) =>
    {
        _ = configuration.ReadFrom.Configuration(context.Configuration)
            .MinimumLevel.Override(openIddictDispatcher, Serilog.Events.LogEventLevel.Warning)
            .WriteTo.Console(formatProvider: CultureInfo.InvariantCulture)
            .WriteTo.File(environmentManager.LogDirectory + "/hub-log-.log",
                rollingInterval: RollingInterval.Day,
                formatProvider: CultureInfo.InvariantCulture);
    });
}

WebApplication app = builder.Build();

// The service is reachable only through Caddy, which terminates HTTPS and supplies these headers.
// Clearing the defaults permits Caddy's dynamically assigned Compose address.
ForwardedHeadersOptions forwardedHeadersOptions = new()
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto,
    ForwardLimit = 1
};
forwardedHeadersOptions.KnownIPNetworks.Clear();
forwardedHeadersOptions.KnownProxies.Clear();
_ = app.UseForwardedHeaders(forwardedHeadersOptions);
app.UseAuthentication();
app.UseAuthorization();
_ = app.MapHealthChecks("/health/live", new HealthCheckOptions
{
    Predicate = _ => false
}).AllowAnonymous();
_ = app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = registration => registration.Tags.Contains("ready")
}).AllowAnonymous();
app.MapControllers();

await app.RunAsync();
