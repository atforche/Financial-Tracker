using Microsoft.AspNetCore.Authorization;

namespace Shared.Authentication;

/// <summary>
/// Requires that the user's role in this app is one of the given roles.
/// </summary>
public sealed class HubRoleRequirement(IReadOnlyCollection<string> roles) : IAuthorizationRequirement
{
    /// <summary>
    /// Gets the roles that meet the requirement.
    /// </summary>
    public IReadOnlyCollection<string> Roles { get; } = roles;
}
