namespace Rest.Authentication;

/// <summary>
/// The roles in launcher tokens.
/// </summary>
public static class LauncherRoles
{
    /// <summary>
    /// Role of users with the administrator flag, who may call the admin API.
    /// </summary>
    public const string Administrator = "administrator";

    /// <summary>
    /// Role of every other user.
    /// </summary>
    public const string Member = "member";
}
