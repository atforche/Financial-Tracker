using System.Globalization;
using System.Security.Claims;
using Domain.Users;
using OpenIddict.Abstractions;
using OpenIddict.Server.AspNetCore;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Rest.SignIn;

/// <summary>
/// Builds the principal that the identity service issues tokens for: one user, for one app.
/// </summary>
public static class TokenPrincipal
{
    /// <summary>
    /// Scopes any app may ask for, besides its own.
    /// </summary>
    private static readonly string[] SharedScopes = [Scopes.OpenId, Scopes.Profile, Scopes.Email, Scopes.OfflineAccess];

    /// <summary>
    /// Creates the principal for a user's grant to an app, with the scopes the app asked for and may have.
    /// </summary>
    public static ClaimsPrincipal Create(User user, AppGrant grant, DateTimeOffset signedInAt, IEnumerable<string> requestedScopes)
    {
        ArgumentNullException.ThrowIfNull(user);
        ArgumentNullException.ThrowIfNull(grant);
        ClaimsIdentity identity = new(OpenIddictServerAspNetCoreDefaults.AuthenticationScheme, Claims.Name, Claims.Role);
        _ = identity.SetClaim(Claims.Subject, user.Id.ToString())
            .SetClaim(Claims.Name, user.DisplayName ?? user.Email)
            .SetClaim(Claims.Email, user.Email)
            .SetClaim(Claims.Role, grant.Role)
            .SetClaim(HubSession.SignedInAtClaim, signedInAt.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture));
        _ = identity.SetScopes(requestedScopes.Where(scope => SharedScopes.Contains(scope) || scope == grant.AppId));
        _ = identity.SetResources(grant.AppId);
        _ = identity.SetDestinations(claim => GetDestinations(claim, identity));
        return new ClaimsPrincipal(identity);
    }

    /// <summary>
    /// Chooses which tokens a claim goes into. The sign-in time stays inside the identity service's own tokens.
    /// </summary>
    private static string[] GetDestinations(Claim claim, ClaimsIdentity identity) => claim.Type switch
    {
        Claims.Subject => [Destinations.AccessToken, Destinations.IdentityToken],
        Claims.Name when identity.HasScope(Scopes.Profile) => [Destinations.AccessToken, Destinations.IdentityToken],
        Claims.Email when identity.HasScope(Scopes.Email) => [Destinations.AccessToken, Destinations.IdentityToken],
        Claims.Name or Claims.Email or Claims.Role => [Destinations.AccessToken],
        _ => [],
    };
}
