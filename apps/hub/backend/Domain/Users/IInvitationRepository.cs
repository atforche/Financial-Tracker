using System.Diagnostics.CodeAnalysis;

namespace Domain.Users;

/// <summary>
/// Persistence operations for invitations.
/// </summary>
public interface IInvitationRepository
{
    /// <summary>
    /// Gets every invitation, including accepted and revoked ones.
    /// </summary>
    IReadOnlyCollection<Invitation> GetAll();

    /// <summary>
    /// Attempts to retrieve an invitation by identifier.
    /// </summary>
    bool TryGetById(Guid id, [NotNullWhen(true)] out Invitation? invitation);

    /// <summary>
    /// Gets the pending invitation for a normalized email address.
    /// </summary>
    Invitation? GetPendingByNormalizedEmail(string normalizedEmail);

    /// <summary>
    /// Adds an invitation to the current unit of work.
    /// </summary>
    void Add(Invitation invitation);

    /// <summary>
    /// Claims a pending invitation in the current transaction, failing if another sign-in claimed it first.
    /// </summary>
    bool TryClaimPending(Invitation invitation, DateTime acceptedAt);
}
