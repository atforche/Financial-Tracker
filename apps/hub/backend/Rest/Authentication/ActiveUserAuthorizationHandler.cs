using Domain.Users;
using Microsoft.AspNetCore.Authorization;

namespace Rest.Authentication;

/// <summary>
/// Requires a token whose user is active.
/// </summary>
internal sealed class ActiveUserAuthorizationHandler(ICurrentUserAccessor currentUserAccessor)
    : AuthorizationHandler<ActiveUserRequirement>
{
    /// <inheritdoc/>
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, ActiveUserRequirement requirement)
    {
        if (context.User.Identity?.IsAuthenticated == true && currentUserAccessor.GetCurrentUser()?.Status == UserStatus.Active)
        {
            context.Succeed(requirement);
        }
        return Task.CompletedTask;
    }
}
