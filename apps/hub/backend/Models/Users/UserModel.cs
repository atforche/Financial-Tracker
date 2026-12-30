namespace Models.Users;

/// <summary>
/// A user, as the admin pages show them.
/// </summary>
public sealed class UserModel
{
    /// <summary>
    /// User identifier.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Current email address from Google.
    /// </summary>
    public required string Email { get; init; }

    /// <summary>
    /// Optional display name from Google.
    /// </summary>
    public required string? DisplayName { get; init; }

    /// <summary>
    /// Whether the user is an administrator.
    /// </summary>
    public required bool IsAdministrator { get; init; }

    /// <summary>
    /// Whether the user may sign in.
    /// </summary>
    public required UserStatusModel Status { get; init; }

    /// <summary>
    /// UTC time at which the user was created.
    /// </summary>
    public required DateTime CreatedAt { get; init; }

    /// <summary>
    /// UTC time of the most recent sign-in.
    /// </summary>
    public required DateTime? LastSignInAt { get; init; }

    /// <summary>
    /// The apps the user may use, with their role in each.
    /// </summary>
    public required IReadOnlyCollection<GrantModel> Grants { get; init; }
}
