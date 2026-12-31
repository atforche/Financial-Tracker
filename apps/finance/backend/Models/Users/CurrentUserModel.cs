namespace Models.Users;

/// <summary>
/// The signed-in user, as the hub describes them.
/// </summary>
public sealed class CurrentUserModel
{
    /// <summary>
    /// The user's id at the hub.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// The user's display name.
    /// </summary>
    public required string Name { get; init; }

    /// <summary>
    /// The user's email address.
    /// </summary>
    public required string Email { get; init; }

    /// <summary>
    /// The user's role in the Financial Tracker.
    /// </summary>
    public required UserRoleModel Role { get; init; }
}
