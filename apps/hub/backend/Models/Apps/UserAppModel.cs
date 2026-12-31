namespace Models.Apps;

/// <summary>
/// One app a user may use, with their role in it.
/// </summary>
public sealed class UserAppModel
{
    /// <summary>
    /// The app.
    /// </summary>
    public required AppModel App { get; init; }

    /// <summary>
    /// The user's role in the app.
    /// </summary>
    public required string Role { get; init; }
}
