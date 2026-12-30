using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.Cookies;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Rest.Authentication;

/// <summary>
/// The identity service's own session: the cookie that keeps a user signed in to the suite.
/// </summary>
public static class HubSession
{
    /// <summary>
    /// Authentication scheme of the session cookie.
    /// </summary>
    public const string Scheme = CookieAuthenticationDefaults.AuthenticationScheme;

    /// <summary>
    /// Claim recording when the user signed in, carried into every token so that refreshes end after <see cref="Lifetime"/>.
    /// </summary>
    public const string SignedInAtClaim = "signed_in_at";

    /// <summary>
    /// How long a sign-in lasts, however often its tokens are refreshed.
    /// </summary>
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(7);

    /// <summary>
    /// Creates the session principal for a signed-in user.
    /// </summary>
    public static ClaimsPrincipal CreatePrincipal(Guid userId, DateTimeOffset signedInAt)
    {
        ClaimsIdentity identity = new(Scheme);
        identity.AddClaim(new Claim(Claims.Subject, userId.ToString()));
        identity.AddClaim(new Claim(SignedInAtClaim, signedInAt.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture)));
        return new ClaimsPrincipal(identity);
    }

    /// <summary>
    /// Reads the user identifier and sign-in time from a session or token principal.
    /// </summary>
    public static bool TryRead(ClaimsPrincipal? principal, out Guid userId, out DateTimeOffset signedInAt)
    {
        signedInAt = default;
        if (!Guid.TryParse(principal?.FindFirst(Claims.Subject)?.Value, out userId)
            || !long.TryParse(principal.FindFirst(SignedInAtClaim)?.Value, NumberStyles.None, CultureInfo.InvariantCulture, out long seconds))
        {
            return false;
        }
        signedInAt = DateTimeOffset.FromUnixTimeSeconds(seconds);
        return true;
    }
}
