using Microsoft.AspNetCore.Authorization;

namespace Shared.Authentication;

/// <summary>
/// Meets a <see cref="HubRoleRequirement"/> when the access token names one of its roles.
/// </summary>
internal sealed class HubRoleAuthorizationHandler : AuthorizationHandler<HubRoleRequirement>
{
    /// <inheritdoc/>
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, HubRoleRequirement requirement)
    {
        HubUser? user = CurrentHubUserAccessor.ReadUser(context.User);
        if (user != null && requirement.Roles.Contains(user.Role, StringComparer.Ordinal))
        {
            context.Succeed(requirement);
        }
        return Task.CompletedTask;
    }
}
