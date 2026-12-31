using System.Data;
using System.Globalization;
using Domain.Users;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Data.Finance;

/// <summary>
/// Copies the Financial Tracker's users, invitations, and audit events into an empty hub database, reading finance's
/// database without changing it.
/// </summary>
/// <remarks>
/// Finance's tables are read with SQL rather than finance's own code, because apps never reference each other.
/// Identifiers carry over, so audit events still point at the users and invitations they describe.
/// </remarks>
public sealed class FinanceImport(DatabaseContext databaseContext)
{
    /// <summary>
    /// The app identifier of the Financial Tracker.
    /// </summary>
    public const string FinanceAppId = "finance";

    /// <summary>
    /// Imports finance's users when the hub has none yet.
    /// </summary>
    /// <returns>The number of users imported, which is zero when the hub already had users.</returns>
    public async Task<int> ImportAsync(string financeDatabasePath, CancellationToken cancellationToken = default)
    {
        await using IDbContextTransaction transaction =
            await databaseContext.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        if (await databaseContext.Users.AnyAsync(cancellationToken))
        {
            return 0;
        }

        await using SqliteConnection finance = new(new SqliteConnectionStringBuilder
        {
            DataSource = financeDatabasePath,
            Mode = SqliteOpenMode.ReadOnly,
        }.ToString());
        await finance.OpenAsync(cancellationToken);

        int userCount = 0;
        await foreach (User user in ReadUsersAsync(finance, cancellationToken))
        {
            _ = databaseContext.Users.Add(user);
            userCount++;
        }
        await foreach (Invitation invitation in ReadInvitationsAsync(finance, cancellationToken))
        {
            _ = databaseContext.Invitations.Add(invitation);
        }
        await foreach (AuditEvent auditEvent in ReadAuditEventsAsync(finance, cancellationToken))
        {
            _ = databaseContext.AuditEvents.Add(auditEvent);
        }

        _ = await databaseContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return userCount;
    }

    /// <summary>
    /// Reads finance's users. Administrators get the hub's administrator flag, and every user a finance grant.
    /// </summary>
    private static async IAsyncEnumerable<User> ReadUsersAsync(
        SqliteConnection finance,
        [System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken cancellationToken)
    {
        await using SqliteCommand command = CreateCommand(finance, """
            SELECT Id, GoogleSubject, Email, NormalizedEmail, DisplayName, Role, Status, CreatedAt, ActivatedAt,
                LastLoginAt, UpdatedAt
            FROM Users
            """);
        await using SqliteDataReader reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            string role = reader.GetString(5);
            DateTime createdAt = ReadTime(reader, 7)!.Value;
            var user = User.Import(
                ReadId(reader, 0)!.Value,
                reader.GetString(1),
                reader.GetString(2),
                reader.GetString(3),
                ReadText(reader, 4),
                role == "Admin",
                ToUserStatus(reader.GetString(6)),
                createdAt,
                ReadTime(reader, 8)!.Value,
                ReadTime(reader, 9),
                ReadTime(reader, 10)!.Value);
            user.SetGrant(FinanceAppId, ToFinanceRole(role), createdAt, null);
            yield return user;
        }
    }

    /// <summary>
    /// Reads finance's invitations, with the finance grant and administrator flag their role gives.
    /// </summary>
    private static async IAsyncEnumerable<Invitation> ReadInvitationsAsync(
        SqliteConnection finance,
        [System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken cancellationToken)
    {
        await using SqliteCommand command = CreateCommand(finance, """
            SELECT Id, Email, NormalizedEmail, Role, Status, CreatedAt, ExpiresAt, InvitedByUserId, AcceptedAt,
                AcceptedByUserId, RevokedAt, RevokedByUserId
            FROM UserInvitations
            """);
        await using SqliteDataReader reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            string role = reader.GetString(3);
            yield return Invitation.Import(
                ReadId(reader, 0)!.Value,
                reader.GetString(1),
                reader.GetString(2),
                role == "Admin",
                [new InvitationGrant(FinanceAppId, ToFinanceRole(role))],
                ToInvitationStatus(reader.GetString(4)),
                ReadTime(reader, 5)!.Value,
                ReadTime(reader, 6),
                ReadId(reader, 7),
                (ReadTime(reader, 8), ReadId(reader, 9)),
                (ReadTime(reader, 10), ReadId(reader, 11)));
        }
    }

    /// <summary>
    /// Reads finance's audit events. A role change becomes a change to the administrator flag, a change to the finance
    /// grant, or both.
    /// </summary>
    private static async IAsyncEnumerable<AuditEvent> ReadAuditEventsAsync(
        SqliteConnection finance,
        [System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken cancellationToken)
    {
        await using SqliteCommand command = CreateCommand(finance, """
            SELECT Id, ActorUserId, Action, TargetUserId, TargetInvitationId, PreviousRole, NewRole, OccurredAt
            FROM UserAdministrationAuditEvents
            """);
        await using SqliteDataReader reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            Guid id = ReadId(reader, 0)!.Value;
            Guid? actor = ReadId(reader, 1);
            Guid? targetUser = ReadId(reader, 3);
            Guid? targetInvitation = ReadId(reader, 4);
            string? previousRole = ReadText(reader, 5);
            string? newRole = ReadText(reader, 6);
            DateTime occurredAt = ReadTime(reader, 7)!.Value;
            AuditEvent Create(Guid eventId, AuditAction action, string? appId, string? previous, string? next) =>
                AuditEvent.Import(eventId, new AuditEvent(action, actor, targetUser, targetInvitation, appId, previous, next, occurredAt));

            string action = reader.GetString(2);
            switch (action)
            {
                case "InvitationCreated":
                    yield return Create(id, AuditAction.InvitationCreated, FinanceAppId, null, ToFinanceRoleOrNull(newRole));
                    break;
                case "InvitationAccepted":
                    yield return Create(id, AuditAction.InvitationAccepted, FinanceAppId, null, ToFinanceRoleOrNull(newRole));
                    break;
                case "InvitationRevoked":
                    yield return Create(id, AuditAction.InvitationRevoked, null, null, null);
                    break;
                case "UserDisabled":
                    yield return Create(id, AuditAction.UserDisabled, null, null, null);
                    break;
                case "UserEnabled":
                    yield return Create(id, AuditAction.UserEnabled, null, null, null);
                    break;
                case "DevelopmentUserBootstrapped":
                    yield return Create(id, AuditAction.DevelopmentUserBootstrapped, null, null, null);
                    break;
                case "RoleChanged":
                    bool wasAdministrator = previousRole == "Admin";
                    bool isAdministrator = newRole == "Admin";
                    string? previousFinanceRole = ToFinanceRoleOrNull(previousRole);
                    string? newFinanceRole = ToFinanceRoleOrNull(newRole);
                    Guid nextId = id;
                    if (wasAdministrator != isAdministrator)
                    {
                        yield return Create(
                            nextId,
                            isAdministrator ? AuditAction.AdministratorAdded : AuditAction.AdministratorRemoved,
                            null,
                            null,
                            null);
                        nextId = Guid.NewGuid();
                    }
                    if (previousFinanceRole != newFinanceRole)
                    {
                        yield return Create(nextId, AuditAction.GrantRoleChanged, FinanceAppId, previousFinanceRole, newFinanceRole);
                    }
                    break;
                default:
                    throw new InvalidOperationException($"Unrecognized finance audit action: {action}");
            }
        }
    }

    /// <summary>
    /// Maps a finance role to the role of the finance grant. Administrators keep standard access to finance.
    /// </summary>
    private static string ToFinanceRole(string role) => role switch
    {
        "Admin" or "Standard" => "standard",
        "ReadOnly" => "read-only",
        _ => throw new InvalidOperationException($"Unrecognized finance role: {role}"),
    };

    /// <summary>
    /// Maps an optional finance role to the role of the finance grant.
    /// </summary>
    private static string? ToFinanceRoleOrNull(string? role) => role == null ? null : ToFinanceRole(role);

    /// <summary>
    /// Maps a finance user status to the hub's.
    /// </summary>
    private static UserStatus ToUserStatus(string status) => status switch
    {
        "Active" => UserStatus.Active,
        "Disabled" => UserStatus.Disabled,
        _ => throw new InvalidOperationException($"Unrecognized finance user status: {status}"),
    };

    /// <summary>
    /// Maps a finance invitation status to the hub's. Finance works out expiry when it reads an invitation, so it never
    /// stores an expired status.
    /// </summary>
    private static InvitationStatus ToInvitationStatus(string status) => status switch
    {
        "Pending" => InvitationStatus.Pending,
        "Accepted" => InvitationStatus.Accepted,
        "Revoked" => InvitationStatus.Revoked,
        _ => throw new InvalidOperationException($"Unrecognized finance invitation status: {status}"),
    };

    /// <summary>
    /// Creates a query against finance's database. Every query is a constant in this class.
    /// </summary>
    [System.Diagnostics.CodeAnalysis.SuppressMessage("Security", "CA2100", Justification = "Every query is a constant.")]
    private static SqliteCommand CreateCommand(SqliteConnection finance, string sql)
    {
        SqliteCommand command = finance.CreateCommand();
        command.CommandText = sql;
        return command;
    }

    /// <summary>
    /// Reads optional text.
    /// </summary>
    private static string? ReadText(SqliteDataReader reader, int ordinal) => reader.IsDBNull(ordinal) ? null : reader.GetString(ordinal);

    /// <summary>
    /// Reads an optional identifier, which finance stores as text.
    /// </summary>
    private static Guid? ReadId(SqliteDataReader reader, int ordinal) =>
        reader.IsDBNull(ordinal) ? null : Guid.Parse(reader.GetString(ordinal), CultureInfo.InvariantCulture);

    /// <summary>
    /// Reads an optional UTC time, which finance stores as text.
    /// </summary>
    private static DateTime? ReadTime(SqliteDataReader reader, int ordinal) => reader.IsDBNull(ordinal)
        ? null
        : DateTime.Parse(
            reader.GetString(ordinal),
            CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal);
}
