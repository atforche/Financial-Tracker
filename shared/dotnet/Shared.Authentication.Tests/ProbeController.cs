using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Shared.Authentication.Tests;

/// <summary>
/// Endpoints behind the test policies, which return the current user.
/// </summary>
[ApiController]
[Route("probe")]
public sealed class ProbeController(ICurrentHubUserAccessor currentUserAccessor) : ControllerBase
{
    /// <summary>
    /// Returns the current user to any role the app knows.
    /// </summary>
    [HttpGet("read")]
    [Authorize(Policy = TestHost.ReaderPolicy)]
    [ProducesResponseType<HubUser>(StatusCodes.Status200OK)]
    public IActionResult Read() => Ok(currentUserAccessor.GetCurrentUser());

    /// <summary>
    /// Returns the current user to a user who may write.
    /// </summary>
    [HttpGet("write")]
    [Authorize(Policy = TestHost.WriterPolicy)]
    [ProducesResponseType<HubUser>(StatusCodes.Status200OK)]
    public IActionResult Write() => Ok(currentUserAccessor.GetCurrentUser());
}
