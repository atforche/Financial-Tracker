using System.Data;
using Data;
using Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Rest.Authentication;

/// <summary>
/// Turns a Google identity into a user at sign-in, accepting their invitation the first time.
/// </summary>
public sealed class IdentityResolver(DatabaseContext databaseContext, UserManagementService userManagementService, TimeProvider timeProvider)
{
    /// <summary>
    /// Resolves the identity in a serialized transaction, returning the user, or <see langword="null"/> when sign-in is refused.
    /// </summary>
    public async Task<User?> ResolveAsync(string? googleSubject, string? email, bool emailVerified, string? displayName)
    {
        await using IDbContextTransaction transaction =
            await databaseContext.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        if (!userManagementService.TryResolveIdentity(
            googleSubject, email, emailVerified, displayName, timeProvider.GetUtcNow().UtcDateTime, out User? user, out _))
        {
            return null;
        }
        _ = await databaseContext.SaveChangesAsync();
        await transaction.CommitAsync();
        return user;
    }
}
