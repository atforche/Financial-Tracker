namespace Models.Users;

/// <summary>
/// A user's access to one app.
/// </summary>
public sealed class GrantModel
{
    /// <summary>
    /// App the grant is for.
    /// </summary>
    public required string AppId { get; init; }

    /// <summary>
    /// The user's role in the app.
    /// </summary>
    public required string Role { get; init; }
}
