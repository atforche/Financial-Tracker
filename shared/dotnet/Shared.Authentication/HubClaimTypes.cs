namespace Shared.Authentication;

/// <summary>
/// Names of the claims in the hub's access tokens.
/// </summary>
public static class HubClaimTypes
{
    /// <summary>
    /// The user's id at the hub.
    /// </summary>
    public const string Subject = "sub";

    /// <summary>
    /// The user's role in the app the token is for.
    /// </summary>
    public const string Role = "role";

    /// <summary>
    /// The user's display name.
    /// </summary>
    public const string Name = "name";

    /// <summary>
    /// The user's email address.
    /// </summary>
    public const string Email = "email";
}
