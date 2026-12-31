using System.Security.Claims;
using Microsoft.AspNetCore.Http;

namespace Shared.Authentication;

/// <summary>
/// Reads the current user from the claims of the request's access token.
/// </summary>
internal sealed class CurrentHubUserAccessor(IHttpContextAccessor httpContextAccessor) : ICurrentHubUserAccessor
{
    /// <inheritdoc/>
    public HubUser? GetCurrentUser()
    {
        ClaimsPrincipal? principal = httpContextAccessor.HttpContext?.User;
        return principal?.Identity?.IsAuthenticated == true ? ReadUser(principal) : null;
    }

    /// <summary>
    /// Returns the user a principal describes, or null when one of the hub's claims is missing.
    /// </summary>
    internal static HubUser? ReadUser(ClaimsPrincipal principal)
    {
        string? subject = principal.FindFirst(HubClaimTypes.Subject)?.Value;
        string? role = principal.FindFirst(HubClaimTypes.Role)?.Value;
        if (!Guid.TryParse(subject, out Guid id) || string.IsNullOrEmpty(role))
        {
            return null;
        }
        return new HubUser
        {
            Id = id,
            Name = principal.FindFirst(HubClaimTypes.Name)?.Value ?? string.Empty,
            Email = principal.FindFirst(HubClaimTypes.Email)?.Value ?? string.Empty,
            Role = role,
        };
    }
}
