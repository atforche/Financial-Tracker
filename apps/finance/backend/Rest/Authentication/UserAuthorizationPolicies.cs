namespace Rest.Authentication;

/// <summary>
/// Names of the Financial Tracker's authorization policies.
/// </summary>
internal static class UserAuthorizationPolicies
{
    /// <summary>
    /// Policy admitting any user with a role in the Financial Tracker.
    /// </summary>
    internal const string ActiveUser = "active-user";
}
