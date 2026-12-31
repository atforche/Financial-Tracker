namespace Rest.Authentication;

/// <summary>
/// Names of the authorization policies for the identity service's API.
/// </summary>
internal static class UserAuthorizationPolicies
{
    /// <summary>
    /// Policy requiring a launcher token for an active user.
    /// </summary>
    internal const string ActiveUser = "active-user";

    /// <summary>
    /// Policy requiring a launcher token for an active administrator.
    /// </summary>
    internal const string Administrator = "administrator";
}
