using Data;
using Data.Users;
using Domain.Apps;
using Domain.Users;
using Microsoft.EntityFrameworkCore;
using Rest.Apps;

namespace Tests.Support;

/// <summary>
/// An isolated, migrated SQLite database with the user management services, for tests.
/// </summary>
internal sealed class TestStore : IAsyncDisposable
{
    /// <summary>
    /// Time used as "now" by tests that do not care about the exact time.
    /// </summary>
    public static readonly DateTime Now = new(2026, 12, 30, 12, 0, 0, DateTimeKind.Utc);

    /// <summary>
    /// The apps the tests can grant: finance, with its two roles, and a second app.
    /// </summary>
    public static readonly IAppCatalog Catalog = new ConfiguredAppCatalog(new Dictionary<string, AppSettings>
    {
        ["finance"] = new() { Name = "Financial Tracker", Roles = ["standard", "read-only"] },
        ["notes"] = new() { Name = "Notes", Roles = ["editor"] },
    });

    private readonly string _databasePath;

    private TestStore(string databasePath, DatabaseContext context)
    {
        _databasePath = databasePath;
        Context = context;
        Users = new UserRepository(context);
        Invitations = new InvitationRepository(context);
        Audits = new AuditEventRepository(context);
        Service = new UserManagementService(Users, Invitations, Audits, Catalog);
    }

    public DatabaseContext Context { get; }

    public UserRepository Users { get; }

    public InvitationRepository Invitations { get; }

    public AuditEventRepository Audits { get; }

    public UserManagementService Service { get; }

    /// <summary>
    /// Creates a store whose database is migrated to the latest migration.
    /// </summary>
    public static async Task<TestStore> CreateAsync()
    {
        string path = CreateDatabasePath();
        DbContextOptionsBuilder<DatabaseContext> options = new();
        DatabaseContext.Configure(options, path);
        DatabaseContext context = new(options.Options);
        await context.Database.MigrateAsync();
        return new TestStore(path, context);
    }

    /// <summary>
    /// Creates a path for a new database file in the temporary folder.
    /// </summary>
    public static string CreateDatabasePath() =>
        Path.Combine(Path.GetTempPath(), $"forche-hub-tests-{Guid.NewGuid():N}.db");

    /// <summary>
    /// Adds an active user directly, bypassing invitations.
    /// </summary>
    public async Task<User> AddUserAsync(string name, bool isAdministrator = false)
    {
        User user = new($"google-{name}", $"{name}@example.com", $"{name}@example.com", name, isAdministrator, Now);
        Users.Add(user);
        _ = await Context.SaveChangesAsync();
        return user;
    }

    /// <summary>
    /// Invites an email address, accepts the invitation as a new Google account, and saves both.
    /// </summary>
    public async Task<User> InviteAndSignInAsync(User administrator, string name, params InvitationGrant[] grants)
    {
        Assert.True(Service.TryCreateInvitation(
            administrator, $"{name}@example.com", false, grants, null, Now, out _, out IEnumerable<UserManagementError> errors));
        Assert.Empty(errors);
        _ = await Context.SaveChangesAsync();
        Assert.True(Service.TryResolveIdentity(
            $"google-{name}", $"{name}@example.com", true, name, Now, out User? user, out errors));
        Assert.Empty(errors);
        _ = await Context.SaveChangesAsync();
        return user!;
    }

    /// <inheritdoc/>
    public async ValueTask DisposeAsync()
    {
        await Context.DisposeAsync();
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        // SQLite keeps write-ahead log and shared-memory files beside the database.
        foreach (string path in new[] { _databasePath, _databasePath + "-wal", _databasePath + "-shm" })
        {
            File.Delete(path);
        }
    }
}
