using Domain.Apps;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Models;
using Models.Apps;
using Rest.Authentication;

namespace Rest.Apps;

/// <summary>
/// Exposes the suite's apps to administrators.
/// </summary>
[ApiController]
[Route("/apps")]
public sealed class AppController(IAppCatalog appCatalog) : ControllerBase
{
    /// <summary>
    /// Lists the apps, with the roles a grant for each can name.
    /// </summary>
    [HttpGet("")]
    [Authorize(Policy = UserAuthorizationPolicies.Administrator)]
    [ProducesResponseType(typeof(CollectionModel<AppModel>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public ActionResult<CollectionModel<AppModel>> GetMany() => Ok(AppConverter.ToModel(appCatalog.Apps));
}
