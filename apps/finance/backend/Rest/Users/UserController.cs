using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Models.Users;
using Rest.Authentication;
using Shared.Authentication;

namespace Rest.Users;

/// <summary>
/// Describes the signed-in user. Users are managed in the hub.
/// </summary>
[ApiController]
[Route("/users")]
public sealed class UserController(ICurrentHubUserAccessor currentUserAccessor) : ControllerBase
{
    /// <summary>
    /// Gets the signed-in user and their role in the Financial Tracker.
    /// </summary>
    [HttpGet("me")]
    [Authorize(Policy = UserAuthorizationPolicies.ActiveUser)]
    [ProducesResponseType(typeof(CurrentUserModel), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public IActionResult GetCurrentUser()
    {
        HubUser? user = currentUserAccessor.GetCurrentUser();
        return user == null ? Forbid() : Ok(UserConverter.ToModel(user));
    }
}
