using Models.Users;

namespace Models.Invitations;

/// <summary>
/// Request to create an invitation.
/// </summary>
public sealed class CreateInvitationModel
{
    /// <summary>
    /// Email address to invite.
    /// </summary>
    public string? Email { get; init; }

    /// <summary>
    /// Whether the new user becomes an administrator.
    /// </summary>
    public bool IsAdministrator { get; init; }

    /// <summary>
    /// The apps and roles the new user gets.
    /// </summary>
    public IReadOnlyCollection<GrantModel>? Grants { get; init; }

    /// <summary>
    /// Optional UTC expiry.
    /// </summary>
    public DateTime? ExpiresAt { get; init; }
}
