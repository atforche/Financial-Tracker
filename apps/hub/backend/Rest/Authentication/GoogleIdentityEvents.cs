using System.Security.Claims;
using Domain.Users;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Rest.Authentication;

/// <summary>
/// Handles a Google sign-in once Google's ID token is validated.
/// </summary>
internal static class GoogleIdentityEvents
{
    /// <summary>
    /// Replaces the Google identity with the user it resolves to, or sends the browser to the refused page.
    /// </summary>
    internal static async Task ResolveAsync(TokenValidatedContext context)
    {
        ClaimsPrincipal? google = context.Principal;
        IdentityResolver resolver = context.HttpContext.RequestServices.GetRequiredService<IdentityResolver>();
        User? user = await resolver.ResolveAsync(
            google?.FindFirst(Claims.Subject)?.Value,
            google?.FindFirst(Claims.Email)?.Value,
            string.Equals(google?.FindFirst(Claims.EmailVerified)?.Value, "true", StringComparison.OrdinalIgnoreCase),
            google?.FindFirst(Claims.Name)?.Value);
        if (user == null)
        {
            context.HandleResponse();
            context.Response.Redirect(HubAuthenticationDefaults.RefusedPath);
            return;
        }
        TimeProvider timeProvider = context.HttpContext.RequestServices.GetRequiredService<TimeProvider>();
        context.Principal = HubSession.CreatePrincipal(user.Id, timeProvider.GetUtcNow());
    }
}
