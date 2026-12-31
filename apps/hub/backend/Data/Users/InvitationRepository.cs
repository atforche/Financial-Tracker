using System.Diagnostics.CodeAnalysis;
using Domain.Users;
using Microsoft.EntityFrameworkCore;

namespace Data.Users;

/// <summary>
/// Entity Framework Core repository for invitations.
/// </summary>
public sealed class InvitationRepository(DatabaseContext databaseContext) : IInvitationRepository
{
    /// <inheritdoc/>
    public IReadOnlyCollection<Invitation> GetAll() => databaseContext.Invitations
        .OrderByDescending(invitation => invitation.CreatedAt)
        .ThenBy(invitation => invitation.Id)
        .ToList();

    /// <inheritdoc/>
    public bool TryGetById(Guid id, [NotNullWhen(true)] out Invitation? invitation)
    {
        invitation = databaseContext.Invitations.SingleOrDefault(candidate => candidate.Id == id)
            ?? databaseContext.Invitations.Local.SingleOrDefault(candidate => candidate.Id == id);
        return invitation != null;
    }

    /// <inheritdoc/>
    public Invitation? GetPendingByNormalizedEmail(string normalizedEmail) => databaseContext.Invitations
        .SingleOrDefault(invitation => invitation.NormalizedEmail == normalizedEmail
            && invitation.Status == InvitationStatus.Pending)
        ?? databaseContext.Invitations.Local.SingleOrDefault(invitation => invitation.NormalizedEmail == normalizedEmail
            && invitation.Status == InvitationStatus.Pending);

    /// <inheritdoc/>
    public void Add(Invitation invitation) => databaseContext.Add(invitation);

    /// <inheritdoc/>
    public bool TryClaimPending(Invitation invitation, DateTime acceptedAt)
    {
        ArgumentNullException.ThrowIfNull(invitation);
        int affectedRows = databaseContext.Invitations
            .Where(candidate => candidate.Id == invitation.Id && candidate.Status == InvitationStatus.Pending)
            .ExecuteUpdate(setters => setters
                .SetProperty(candidate => candidate.Status, InvitationStatus.Accepted)
                .SetProperty(candidate => candidate.AcceptedAt, acceptedAt));
        return affectedRows == 1;
    }
}
