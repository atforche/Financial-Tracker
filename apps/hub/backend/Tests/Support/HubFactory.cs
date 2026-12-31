using Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using OpenIddict.Server;
using Shared.Testing;

namespace Tests.Support;

/// <summary>
/// Hosts the identity service in development mode on its own database and keys, with two apps configured to sign in
/// (finance and notes) and one that is not (photos).
/// </summary>
internal sealed class HubFactory : WebApplicationFactory<Program>
{
    /// <summary>
    /// Public address of the finance app in tests.
    /// </summary>
    public const string FinanceUrl = "https://finance.example.test/";

    /// <summary>
    /// Public address of the launcher in tests.
    /// </summary>
    public const string LauncherUrl = "https://launcher.example.test/";

    /// <summary>
    /// Client secret of every app in tests.
    /// </summary>
    public const string ClientSecret = "test-secret";

    private readonly string? _financeSecret;
    private readonly bool _ownsDirectory;

    /// <summary>
    /// Constructs a host, optionally with a different secret for finance, or in a folder the caller deletes.
    /// </summary>
    public HubFactory(string? financeSecret = null, string? directory = null)
    {
        _financeSecret = financeSecret;
        _ownsDirectory = directory == null;
        DirectoryPath = directory ?? Path.Combine(Path.GetTempPath(), $"forche-hub-host-{Guid.NewGuid():N}");
        _ = Directory.CreateDirectory(DirectoryPath);
        DbContextOptionsBuilder<DatabaseContext> options = new();
        DatabaseContext.Configure(options, DatabasePath);
        using DatabaseContext context = new(options.Options);
        context.Database.Migrate();
    }

    /// <summary>
    /// Folder holding the host's database and keys.
    /// </summary>
    public string DirectoryPath { get; }

    /// <summary>
    /// The clock the host uses.
    /// </summary>
    public TestClock Clock { get; } = new();

    /// <summary>
    /// Every log message the host writes, at every level.
    /// </summary>
    public CapturedLogs Logs { get; } = new();

    private string DatabasePath => Path.Combine(DirectoryPath, "hub.db");

    /// <summary>
    /// Runs an action with the host's services in a new scope.
    /// </summary>
    public async Task WithScopeAsync(Func<IServiceProvider, Task> action)
    {
        ArgumentNullException.ThrowIfNull(action);
        await using AsyncServiceScope scope = Services.CreateAsyncScope();
        await action(scope.ServiceProvider);
    }

    /// <inheritdoc/>
    protected override void ConfigureWebHost(IWebHostBuilder builder) => builder
        .ConfigureLogging(logging => logging.AddProvider(Logs).SetMinimumLevel(LogLevel.Trace))
        .UseSetting("DATABASE_PATH", DatabasePath)
        .UseSetting("KEYS_DIRECTORY", Path.Combine(DirectoryPath, "keys"))
        .UseSetting("HUB_ISSUER", "http://localhost/")
        .UseSetting("AUTH_MODE", "development")
        .UseSetting("Apps:finance:Url", FinanceUrl)
        .UseSetting("Apps:finance:ClientSecret", _financeSecret ?? ClientSecret)
        .UseSetting("Apps:notes:Name", "Notes")
        .UseSetting("Apps:notes:Roles:0", "editor")
        .UseSetting("Apps:notes:Url", "https://notes.example.test/")
        .UseSetting("Apps:notes:ClientSecret", ClientSecret)
        .UseSetting("Launcher:Url", LauncherUrl)
        .UseSetting("Launcher:ClientSecret", ClientSecret)
        .UseSetting("Apps:photos:Name", "Photos")
        .UseSetting("Apps:photos:Roles:0", "viewer")
        .ConfigureTestServices(services =>
        {
            _ = services.AddSingleton<TimeProvider>(Clock);
            _ = services.Configure<OpenIddictServerOptions>(options => options.TimeProvider = Clock);
        });

    /// <inheritdoc/>
    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        if (_ownsDirectory)
        {
            Directory.Delete(DirectoryPath, recursive: true);
        }
    }
}
