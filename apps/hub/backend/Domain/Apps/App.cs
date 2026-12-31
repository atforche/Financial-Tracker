namespace Domain.Apps;

/// <summary>
/// An app in the suite that users can be granted access to.
/// </summary>
/// <param name="Id">Stable identifier, also the app's token audience and scope.</param>
/// <param name="Name">Name shown in the launcher.</param>
/// <param name="Description">Short description shown in the launcher.</param>
/// <param name="Icon">Name of the icon shown in the launcher.</param>
/// <param name="Roles">Roles a grant for this app can name.</param>
/// <param name="Url">Public address of the app, set at deployment.</param>
public sealed record App(string Id, string Name, string Description, string Icon, IReadOnlyList<string> Roles, Uri? Url = null)
{
    /// <summary>
    /// Determines whether a role is one of this app's roles.
    /// </summary>
    public bool HasRole(string? role) => role != null && Roles.Contains(role, StringComparer.Ordinal);
}
