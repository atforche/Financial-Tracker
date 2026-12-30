namespace Models.Users;

/// <summary>
/// Request to grant an app, or change the user's role in it.
/// </summary>
public sealed class SetGrantModel
{
    /// <summary>
    /// The role in the app.
    /// </summary>
    public string? Role { get; init; }
}
