using Data;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Shared.Testing;

namespace Tests.Support;

/// <summary>
/// Creates an application instance backed by an isolated SQLite database.
/// </summary>
internal sealed class FinancialTrackerApplicationFactory : WebApplicationFactory<Program>
{
    /// <summary>
    /// Gets the issuer of the test application's access tokens.
    /// </summary>
    public HubTokens Tokens { get; } = new();

    /// <summary>
    /// Gets the log messages the application wrote, when the factory captures them.
    /// </summary>
    public CapturedLogs Logs { get; } = new();

    private readonly string _databasePath = Path.Combine(Path.GetTempPath(), $"financial-tracker-tests-{Guid.NewGuid():N}.db");

    private readonly bool _capturesLogs;

    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    /// <param name="capturesLogs">Whether to keep every log message, at every level, in <see cref="Logs"/>.</param>
    public FinancialTrackerApplicationFactory(bool capturesLogs = false)
    {
        _capturesLogs = capturesLogs;
        Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", "Testing");
    }

    /// <inheritdoc/>
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        _ = builder.UseEnvironment("Testing");
        _ = builder.UseSetting("DATABASE_PATH", _databasePath);
        _ = builder.UseSetting("HUB_ISSUER", HubTokens.Issuer);
        if (_capturesLogs)
        {
            _ = builder.ConfigureLogging(logging => logging.AddProvider(Logs).SetMinimumLevel(LogLevel.Trace));
        }
        _ = builder.ConfigureServices(services =>
        {
            _ = services.ConfigureDbContext<DatabaseContext>(options =>
                options.ConfigureWarnings(warnings => warnings.Throw(RelationalEventId.MultipleCollectionIncludeWarning)));
            // Tokens are checked against the test key instead of the hub's discovery document.
            _ = services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options =>
                options.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(Tokens.Configuration));
        });
    }

    /// <summary>
    /// Applies the application's migrations to this test database.
    /// </summary>
    public async Task InitializeDatabaseAsync()
    {
        using IServiceScope scope = Services.CreateScope();
        DatabaseContext databaseContext = scope.ServiceProvider.GetRequiredService<DatabaseContext>();
        await databaseContext.Database.MigrateAsync();
    }

    /// <inheritdoc/>
    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing)
        {
            TestDatabaseFiles.Delete(_databasePath);
            Tokens.Dispose();
        }
    }
}
