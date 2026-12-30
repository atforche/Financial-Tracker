namespace Rest.Authentication;

/// <summary>
/// Names, paths, and lifetimes used by sign-in.
/// </summary>
public static class HubAuthenticationDefaults
{
    /// <summary>
    /// Authentication scheme of the Google sign-in.
    /// </summary>
    public const string GoogleScheme = "Google";

    /// <summary>
    /// Path of the page shown when a sign-in is refused.
    /// </summary>
    public const string RefusedPath = "/sign-in/refused";

    /// <summary>
    /// Path of the development sign-in page.
    /// </summary>
    public const string DevelopmentPath = "/development/sign-in";

    /// <summary>
    /// How long an access token lasts, and so the longest that removed access can still be used.
    /// </summary>
    public static readonly TimeSpan AccessTokenLifetime = TimeSpan.FromMinutes(10);

    /// <summary>
    /// How long an already-used refresh token is still accepted, so that two requests refreshing together do not
    /// count as reuse.
    /// </summary>
    public static readonly TimeSpan RefreshTokenReuseLeeway = TimeSpan.FromSeconds(5);
}
