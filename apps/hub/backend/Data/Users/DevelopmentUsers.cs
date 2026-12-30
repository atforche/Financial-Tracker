using System.Data;
using Domain.Apps;
using Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Data.Users;

/// <summary>
/// Creates the fixed identities that local development signs in as, in place of Google accounts.
/// </summary>
public sealed class DevelopmentUsers(DatabaseContext databaseContext, IAppCatalog appCatalog)
{
    /// <summary>
    /// The development identities, the same in every app's local setup.
    /// </summary>
    public static readonly IReadOnlyList<DevelopmentIdentity> Identities =
    [
        new("local-developer", "Administrator", true, false),
        new("local-standard", "Standard user", false, false),
        new("local-read-only", "Read-only user", false, true),
    ];

    /// <summary>
    /// The role read-only identities are given, in apps that have it.
    /// </summary>
    public const string ReadOnlyRole = "read-only";

    /// <summary>
    /// Creates any missing development identity, with a grant for every app.
    /// </summary>
    public async Task EnsureAsync(DateTime now, CancellationToken cancellationToken = default)
    {
        await using IDbContextTransaction transaction =
            await databaseContext.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        UserRepository users = new(databaseContext);
        foreach (DevelopmentIdentity identity in Identities.Where(identity => users.GetByGoogleSubject(identity.Subject) == null))
        {
            string email = $"{identity.Subject}@example.test";
            User user = new(identity.Subject, email, email, identity.DisplayName, identity.IsAdministrator, now);
            foreach (App app in appCatalog.Apps)
            {
                string? role = identity.ReadOnly ? app.Roles.FirstOrDefault(role => role == ReadOnlyRole) : app.Roles.Count > 0 ? app.Roles[0] : null;
                if (role != null)
                {
                    user.SetGrant(app.Id, role, now, null);
                }
            }
            users.Add(user);
            databaseContext.Add(new AuditEvent(AuditAction.DevelopmentUserBootstrapped, null, user.Id, null, null, null, null, now));
        }
        _ = await databaseContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }
}
