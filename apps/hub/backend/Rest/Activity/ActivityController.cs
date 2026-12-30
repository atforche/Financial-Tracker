using Domain.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Models;
using Models.Activity;
using Rest.Authentication;

namespace Rest.Activity;

/// <summary>
/// Exposes the audit log to administrators.
/// </summary>
[ApiController]
[Route("/activity")]
public sealed class ActivityController(IAuditEventRepository auditEventRepository) : ControllerBase
{
    /// <summary>
    /// Lists audit events, newest first, matching every filter given.
    /// </summary>
    [HttpGet("")]
    [Authorize(Policy = UserAuthorizationPolicies.Administrator)]
    [ProducesResponseType(typeof(CollectionModel<AuditEventModel>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public ActionResult<CollectionModel<AuditEventModel>> GetMany([FromQuery] ActivityQueryParameterModel query)
    {
        AuditAction? action = AuditEventConverter.ToDomain(query.Action);
        return Ok(AuditEventConverter.ToModel(auditEventRepository.GetAll()
            .Where(auditEvent => query.UserId == null || auditEvent.TargetUserId == query.UserId || auditEvent.ActorUserId == query.UserId)
            .Where(auditEvent => query.AppId == null || auditEvent.AppId == query.AppId)
            .Where(auditEvent => action == null || auditEvent.Action == action)
            .ToList()));
    }
}
