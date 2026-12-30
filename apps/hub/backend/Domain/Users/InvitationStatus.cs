namespace Domain.Users;

/// <summary>
/// Lifecycle status of an invitation.
/// </summary>
public enum InvitationStatus
{
    /// <summary>
    /// The invitation can be accepted.
    /// </summary>
    Pending,

    /// <summary>
    /// The invitation was accepted by a new user.
    /// </summary>
    Accepted,

    /// <summary>
    /// An administrator revoked the invitation before it was accepted.
    /// </summary>
    Revoked,
}
