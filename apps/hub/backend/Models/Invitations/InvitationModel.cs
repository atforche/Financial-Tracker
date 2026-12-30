using Models.Users;

namespace Models.Invitations;

/// <summary>
/// An invitation, as the admin pages show it.
/// </summary>
public sealed class InvitationModel
{
    /// <summary>
    /// Invitation identifier.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Invited email address.
    /// </summary>
    public required string Email { get; init; }

    /// <summary>
    /// Whether the new user becomes an administrator.
    /// </summary>
    public required bool IsAdministrator { get; init; }

    /// <summary>
    /// The apps and roles the new user gets.
    /// </summary>
    public required IReadOnlyCollection<GrantModel> Grants { get; init; }

    /// <summary>
    /// Lifecycle status.
    /// </summary>
    public required InvitationStatusModel Status { get; init; }

    /// <summary>
    /// UTC time at which the invitation was created.
    /// </summary>
    public required DateTime CreatedAt { get; init; }

    /// <summary>
    /// Optional UTC expiry.
    /// </summary>
    public required DateTime? ExpiresAt { get; init; }
}
