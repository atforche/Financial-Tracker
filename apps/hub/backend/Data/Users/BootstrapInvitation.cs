using System.Data;
using System.Diagnostics.CodeAnalysis;
using Domain.Apps;
using Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Data.Users;

/// <summary>
/// Creates the first administrator's invitation while the suite has no active administrator.
/// </summary>
public sealed class BootstrapInvitation(DatabaseContext databaseContext)
{
    /// <summary>
    /// Creates the invitation in a serialized transaction, or does nothing when it is not needed.
    /// </summary>
    public async Task CreateAsync(string email, CancellationToken cancellationToken = default)
    {
        await using IDbContextTransaction transaction =
            await databaseContext.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        UserManagementService service = new(
            new UserRepository(databaseContext),
            new InvitationRepository(databaseContext),
            new AuditEventRepository(databaseContext),
            new NoApps());
        if (!service.TryCreateBootstrapInvitation(email, DateTime.UtcNow, out _, out IEnumerable<UserManagementError> errors))
        {
            throw new InvalidOperationException(string.Join(" ", errors.Select(error => error.Message)));
        }

        _ = await databaseContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    /// <summary>
    /// An empty app list: the bootstrap invitation grants no apps, so it needs none.
    /// </summary>
    private sealed class NoApps : IAppCatalog
    {
        /// <inheritdoc/>
        public IReadOnlyCollection<App> Apps => [];

        /// <inheritdoc/>
        public bool TryGet(string? appId, [NotNullWhen(true)] out App? app)
        {
            app = null;
            return false;
        }
    }
}
