namespace Models.Invitations;

/// <summary>
/// Lifecycle status of an invitation, in the REST API.
/// </summary>
public enum InvitationStatusModel
{
    /// <summary>
    /// The invitation can be accepted.
    /// </summary>
    Pending,

    /// <summary>
    /// The invitation passed its expiry before it was accepted.
    /// </summary>
    Expired,

    /// <summary>
    /// The invitation was accepted by a new user.
    /// </summary>
    Accepted,

    /// <summary>
    /// An administrator revoked the invitation.
    /// </summary>
    Revoked,
}
