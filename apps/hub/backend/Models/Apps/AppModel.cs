namespace Models.Apps;

/// <summary>
/// An app in the suite, with the roles a grant for it can name.
/// </summary>
public sealed class AppModel
{
    /// <summary>
    /// App identifier.
    /// </summary>
    public required string Id { get; init; }

    /// <summary>
    /// Name shown in the launcher.
    /// </summary>
    public required string Name { get; init; }

    /// <summary>
    /// Short description shown in the launcher.
    /// </summary>
    public required string Description { get; init; }

    /// <summary>
    /// Name of the icon shown in the launcher.
    /// </summary>
    public required string Icon { get; init; }

    /// <summary>
    /// Roles a grant for the app can name.
    /// </summary>
    public required IReadOnlyCollection<string> Roles { get; init; }

    /// <summary>
    /// Public address of the app, where the launcher sends the user, or null where the app is not deployed.
    /// </summary>
    public required Uri? Url { get; init; }
}
