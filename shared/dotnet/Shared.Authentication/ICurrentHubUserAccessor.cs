namespace Shared.Authentication;

/// <summary>
/// Gives the user the current request's access token was issued to.
/// </summary>
public interface ICurrentHubUserAccessor
{
    /// <summary>
    /// Returns the current user, or null when the request carries no valid access token.
    /// </summary>
    HubUser? GetCurrentUser();
}
