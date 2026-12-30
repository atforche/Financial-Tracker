using Data;
using Data.Users;
using Domain.Apps;
using Domain.Users;
using Rest.Apps;

WebApplicationBuilder builder = WebApplication.CreateBuilder(args);
string databasePath = builder.Configuration["DATABASE_PATH"]
    ?? throw new InvalidOperationException("Environment variable 'DATABASE_PATH' is not set.");
Dictionary<string, AppSettings> apps = builder.Configuration.GetSection("Apps").Get<Dictionary<string, AppSettings>>()
    ?? throw new InvalidOperationException("No apps are configured.");

builder.Services.AddDbContext<DatabaseContext>(options => DatabaseContext.Configure(options, databasePath));
builder.Services.AddOpenIddict().AddCore(options => options.UseEntityFrameworkCore().UseDbContext<DatabaseContext>());
builder.Services.AddSingleton<IReadOnlyDictionary<string, AppSettings>>(apps);
builder.Services.AddSingleton<IAppCatalog>(new ConfiguredAppCatalog(apps));
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IInvitationRepository, InvitationRepository>();
builder.Services.AddScoped<IAuditEventRepository, AuditEventRepository>();
builder.Services.AddScoped<UserManagementService>();
builder.Services.AddHostedService<ClientRegistration>();

WebApplication app = builder.Build();
app.MapGet("/health", () => Results.Ok());
await app.RunAsync();

