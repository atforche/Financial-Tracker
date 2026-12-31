using Microsoft.AspNetCore.Authorization;

namespace Shared.Authentication;

/// <summary>
/// Builds an app's authorization policies from the user's role in it.
/// </summary>
public static class HubAuthorizationPolicies
{
    /// <summary>
    /// Adds a policy that admits a signed-in user whose role in this app is one of the given roles.
    /// </summary>
    /// <param name="options">The app's authorization options.</param>
    /// <param name="name">The policy's name.</param>
    /// <param name="roles">The roles the policy admits.</param>
    public static void AddRolePolicy(AuthorizationOptions options, string name, params string[] roles)
    {
        ArgumentNullException.ThrowIfNull(options);
        options.AddPolicy(name, policy => policy
            .RequireAuthenticatedUser()
            .AddRequirements(new HubRoleRequirement(roles)));
    }
}
