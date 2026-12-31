using Domain.Users;
using Models;
using Models.Invitations;
using Models.Users;

namespace Rest.Invitations;

/// <summary>
/// Converts invitations to and from REST API models.
/// </summary>
internal static class InvitationConverter
{
    /// <summary>
    /// Converts an invitation to its REST representation, as it stands at a given time.
    /// </summary>
    internal static InvitationModel ToModel(Invitation invitation, DateTime now) => new()
    {
        Id = invitation.Id,
        Email = invitation.Email,
        IsAdministrator = invitation.IsAdministrator,
        Grants = invitation.Grants.Select(grant => new GrantModel { AppId = grant.AppId, Role = grant.Role }).ToList(),
        Status = invitation.Status switch
        {
            InvitationStatus.Pending => invitation.IsAcceptable(now) ? InvitationStatusModel.Pending : InvitationStatusModel.Expired,
            InvitationStatus.Accepted => InvitationStatusModel.Accepted,
            InvitationStatus.Revoked => InvitationStatusModel.Revoked,
            _ => throw new InvalidOperationException($"Unrecognized invitation status: {invitation.Status}"),
        },
        CreatedAt = invitation.CreatedAt,
        ExpiresAt = invitation.ExpiresAt,
    };

    /// <summary>
    /// Converts a collection of invitations to a REST collection.
    /// </summary>
    internal static CollectionModel<InvitationModel> ToModel(IReadOnlyCollection<Invitation> invitations, DateTime now) => new()
    {
        Items = invitations.Select(invitation => ToModel(invitation, now)).ToList(),
        TotalCount = invitations.Count,
    };

    /// <summary>
    /// Converts requested grants to an invitation's grants.
    /// </summary>
    internal static IReadOnlyCollection<InvitationGrant> ToDomain(IReadOnlyCollection<GrantModel>? grants) =>
        (grants ?? []).Select(grant => new InvitationGrant(grant.AppId, grant.Role)).ToList();
}
