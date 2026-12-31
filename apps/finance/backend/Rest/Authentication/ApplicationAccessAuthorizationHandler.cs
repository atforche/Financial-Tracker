using Microsoft.AspNetCore.Authorization;
using Shared.Authentication;

namespace Rest.Authentication;

/// <summary>
/// Admits reads for every role in the Financial Tracker, and changes only for the standard role.
/// </summary>
internal sealed class ApplicationAccessAuthorizationHandler(
    IHttpContextAccessor httpContextAccessor,
    ICurrentHubUserAccessor currentUserAccessor)
    : AuthorizationHandler<ApplicationAccessRequirement>
{
    /// <inheritdoc/>
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        ApplicationAccessRequirement requirement)
    {
        HubUser? user = currentUserAccessor.GetCurrentUser();
        HttpRequest? request = httpContextAccessor.HttpContext?.Request;
        if (user == null || request == null)
        {
            return Task.CompletedTask;
        }
        bool isReadRequest = HttpMethods.IsGet(request.Method)
            || HttpMethods.IsHead(request.Method)
            || HttpMethods.IsOptions(request.Method);
        if (user.Role == FinanceRoles.Standard || (isReadRequest && user.Role == FinanceRoles.ReadOnly))
        {
            context.Succeed(requirement);
        }
        return Task.CompletedTask;
    }
}
