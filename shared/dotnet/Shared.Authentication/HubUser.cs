namespace Shared.Authentication;

/// <summary>
/// The user an access token was issued to, as the hub describes them.
/// </summary>
public sealed class HubUser
{
    /// <summary>
    /// Gets the user's id at the hub, the same in every app.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the user's display name.
    /// </summary>
    public required string Name { get; init; }

    /// <summary>
    /// Gets the user's email address.
    /// </summary>
    public required string Email { get; init; }

    /// <summary>
    /// Gets the user's role in this app.
    /// </summary>
    public required string Role { get; init; }
}
