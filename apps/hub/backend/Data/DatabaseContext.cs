using Domain.Users;
using Microsoft.EntityFrameworkCore;

namespace Data;

/// <summary>
/// Database context for the identity service: users, invitations, the audit log, and OpenIddict's own tables.
/// </summary>
public class DatabaseContext(DbContextOptions<DatabaseContext> options) : DbContext(options)
{
    /// <summary>
    /// Users in the database.
    /// </summary>
    internal DbSet<User> Users { get; set; } = default!;

    /// <summary>
    /// Invitations in the database.
    /// </summary>
    internal DbSet<Invitation> Invitations { get; set; } = default!;

    /// <summary>
    /// Audit events in the database.
    /// </summary>
    internal DbSet<AuditEvent> AuditEvents { get; set; } = default!;

    /// <summary>
    /// Checks that the database can be reached and is fully migrated, throwing when it is not.
    /// </summary>
    public void RunHealthCheck()
    {
        if (!Database.CanConnect() || Database.GetPendingMigrations().Any())
        {
            throw new InvalidOperationException("The database is not reachable or not fully migrated.");
        }
    }

    /// <summary>
    /// Configures a context for a SQLite database file, with OpenIddict's entities included.
    /// </summary>
    public static void Configure(DbContextOptionsBuilder options, string databasePath)
    {
        ArgumentNullException.ThrowIfNull(options);
        _ = options.UseSqlite($"Data Source={databasePath}");
        _ = options.UseOpenIddict();
    }

    /// <inheritdoc/>
    protected override void OnModelCreating(ModelBuilder modelBuilder) =>
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(DatabaseContext).Assembly);
}
