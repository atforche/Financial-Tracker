using System.Globalization;
using Microsoft.Data.Sqlite;

namespace Tests.Support;

/// <summary>
/// A Financial Tracker database holding only its user tables, built with the same columns finance's migrations create.
/// </summary>
internal sealed class FinanceDatabase : IDisposable
{
    private readonly string _directory = Path.Combine(Path.GetTempPath(), "hub-tests", Guid.NewGuid().ToString("N"));

    private FinanceDatabase()
    {
        _ = Directory.CreateDirectory(_directory);
        Execute("""
            CREATE TABLE Users (
                Id TEXT NOT NULL PRIMARY KEY, GoogleSubject TEXT NOT NULL, Email TEXT NOT NULL,
                NormalizedEmail TEXT NOT NULL, DisplayName TEXT NULL, Role TEXT NOT NULL, Status TEXT NOT NULL,
                CreatedAt TEXT NOT NULL, ActivatedAt TEXT NOT NULL, LastLoginAt TEXT NULL, UpdatedAt TEXT NOT NULL);
            CREATE TABLE UserInvitations (
                Id TEXT NOT NULL PRIMARY KEY, Email TEXT NOT NULL, NormalizedEmail TEXT NOT NULL, Role TEXT NOT NULL,
                Status TEXT NOT NULL, CreatedAt TEXT NOT NULL, ExpiresAt TEXT NULL, InvitedByUserId TEXT NULL,
                AcceptedAt TEXT NULL, AcceptedByUserId TEXT NULL, RevokedAt TEXT NULL, RevokedByUserId TEXT NULL);
            CREATE TABLE UserAdministrationAuditEvents (
                Id TEXT NOT NULL PRIMARY KEY, ActorUserId TEXT NULL, IsSystemActor INTEGER NOT NULL, Action TEXT NOT NULL,
                TargetUserId TEXT NULL, TargetInvitationId TEXT NULL, PreviousRole TEXT NULL, NewRole TEXT NULL,
                OccurredAt TEXT NOT NULL);
            """);
    }

    /// <summary>
    /// Path to the database file.
    /// </summary>
    public string FilePath => Path.Combine(_directory, "finance.db");

    /// <summary>
    /// Creates an empty finance database.
    /// </summary>
    public static FinanceDatabase Create() => new();

    /// <summary>
    /// Formats a time the way Entity Framework Core stores it in SQLite.
    /// </summary>
    public static string Time(DateTime time) => time.ToString("yyyy-MM-dd HH:mm:ss.FFFFFFF", CultureInfo.InvariantCulture);

    /// <summary>
    /// Adds a user, returning their identifier.
    /// </summary>
    public Guid AddUser(string subject, string role, string status = "Active")
    {
        var id = Guid.NewGuid();
        string at = Time(TestStore.Now.AddDays(-30));
        Execute(
            $"INSERT INTO Users VALUES ('{id:D}', '{subject}', '{subject}@Example.com', '{subject}@example.com', "
            + $"'{subject} name', '{role}', '{status}', '{at}', '{at}', NULL, '{at}')");
        return id;
    }

    /// <summary>
    /// Adds an invitation, returning its identifier.
    /// </summary>
    public Guid AddInvitation(string email, string role, string status, Guid invitedBy, Guid? acceptedBy = null)
    {
        var id = Guid.NewGuid();
        string at = Time(TestStore.Now.AddDays(-20));
        string accepted = acceptedBy == null ? "NULL, NULL" : $"'{at}', '{acceptedBy:D}'";
        string revoked = status == "Revoked" ? $"'{at}', '{invitedBy:D}'" : "NULL, NULL";
        Execute(
            $"INSERT INTO UserInvitations VALUES ('{id:D}', '{email}', '{email}', "
            + $"'{role}', '{status}', '{at}', '{Time(TestStore.Now.AddDays(10))}', '{invitedBy:D}', {accepted}, {revoked})");
        return id;
    }

    /// <summary>
    /// Adds an audit event.
    /// </summary>
    public void AddAuditEvent(string action, Guid? actor, Guid? targetUser, Guid? targetInvitation, string? previousRole, string? newRole)
    {
        static string Text(object? value) => value == null ? "NULL" : $"'{value}'";
        Execute(
            $"INSERT INTO UserAdministrationAuditEvents VALUES ('{Guid.NewGuid():D}', {Text(actor)}, {(actor == null ? 1 : 0)}, "
            + $"'{action}', {Text(targetUser)}, {Text(targetInvitation)}, {Text(previousRole)}, {Text(newRole)}, "
            + $"'{Time(TestStore.Now.AddDays(-10))}')");
    }

    /// <inheritdoc/>
    public void Dispose()
    {
        SqliteConnection.ClearAllPools();
        Directory.Delete(_directory, recursive: true);
    }

    [System.Diagnostics.CodeAnalysis.SuppressMessage("Security", "CA2100", Justification = "Test data written by the tests.")]
    private void Execute(string sql)
    {
        using SqliteConnection connection = new($"Data Source={FilePath}");
        connection.Open();
        using SqliteCommand command = connection.CreateCommand();
        command.CommandText = sql;
        _ = command.ExecuteNonQuery();
    }
}
