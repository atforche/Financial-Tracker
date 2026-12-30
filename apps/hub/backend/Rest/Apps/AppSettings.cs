namespace Rest.Apps;

/// <summary>
/// One app's configuration, from the committed app list and the deployment's settings.
/// </summary>
public sealed class AppSettings
{
    /// <summary>
    /// Name shown in the launcher.
    /// </summary>
    public string Name { get; set; } = "";

    /// <summary>
    /// Short description shown in the launcher.
    /// </summary>
    public string Description { get; set; } = "";

    /// <summary>
    /// Name of the icon shown in the launcher.
    /// </summary>
    public string Icon { get; set; } = "";

    /// <summary>
    /// Roles a grant for the app can name.
    /// </summary>
    public IReadOnlyList<string> Roles { get; set; } = [];

    /// <summary>
    /// Public address of the app's frontend, set at deployment.
    /// </summary>
    public Uri? Url { get; set; }

    /// <summary>
    /// Secret the app's frontend uses to sign in through the identity service, set at deployment.
    /// </summary>
    public string? ClientSecret { get; set; }
}
