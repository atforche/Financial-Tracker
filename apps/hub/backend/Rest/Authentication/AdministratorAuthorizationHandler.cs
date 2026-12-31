using Domain.Users;
using Microsoft.AspNetCore.Authorization;

namespace Rest.Authentication;

/// <summary>
/// Requires a token whose user is an active administrator now, whatever role the token was issued with.
/// </summary>
internal sealed class AdministratorAuthorizationHandler(ICurrentUserAccessor currentUserAccessor)
    : AuthorizationHandler<AdministratorRequirement>
{
    /// <inheritdoc/>
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, AdministratorRequirement requirement)
    {
        User? user = currentUserAccessor.GetCurrentUser();
        if (context.User.Identity?.IsAuthenticated == true && user?.Status == UserStatus.Active && user.IsAdministrator)
        {
            context.Succeed(requirement);
        }
        return Task.CompletedTask;
    }
}
