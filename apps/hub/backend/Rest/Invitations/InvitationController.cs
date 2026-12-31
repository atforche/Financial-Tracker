using System.Data;
using Data;
using Domain.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore.Storage;
using Models;
using Models.Invitations;
using Rest.Authentication;
using Rest.Users;

namespace Rest.Invitations;

/// <summary>
/// Exposes invitations to administrators.
/// </summary>
[ApiController]
[Route("/invitations")]
[Authorize(Policy = UserAuthorizationPolicies.Administrator)]
public sealed class InvitationController(
    UnitOfWork unitOfWork,
    IInvitationRepository invitationRepository,
    UserManagementService userManagementService,
    ICurrentUserAccessor currentUserAccessor,
    TimeProvider timeProvider) : ControllerBase
{
    /// <summary>
    /// Lists every invitation.
    /// </summary>
    [HttpGet("")]
    [ProducesResponseType(typeof(CollectionModel<InvitationModel>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public ActionResult<CollectionModel<InvitationModel>> GetMany() =>
        Ok(InvitationConverter.ToModel(invitationRepository.GetAll(), timeProvider.GetUtcNow().UtcDateTime));

    /// <summary>
    /// Creates an invitation.
    /// </summary>
    [HttpPost("")]
    [ProducesResponseType(typeof(InvitationModel), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> CreateAsync(CreateInvitationModel? request, CancellationToken cancellationToken)
    {
        await using IDbContextTransaction transaction =
            await unitOfWork.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        User? actor = currentUserAccessor.GetCurrentUser();
        if (actor == null)
        {
            await transaction.RollbackAsync(cancellationToken);
            return new StatusCodeResult(StatusCodes.Status403Forbidden);
        }
        DateTime now = timeProvider.GetUtcNow().UtcDateTime;
        if (!userManagementService.TryCreateInvitation(
            actor,
            request?.Email,
            request?.IsAdministrator ?? false,
            InvitationConverter.ToDomain(request?.Grants),
            request?.ExpiresAt,
            now,
            out Invitation? invitation,
            out IEnumerable<UserManagementError> errors))
        {
            await transaction.RollbackAsync(cancellationToken);
            return UserManagementErrorHelper.ToActionResult("Unable to create the invitation.", errors);
        }

        await unitOfWork.SaveChangesAsync();
        await transaction.CommitAsync(cancellationToken);
        return Created(new Uri($"/invitations/{invitation.Id}", UriKind.Relative), InvitationConverter.ToModel(invitation, now));
    }

    /// <summary>
    /// Revokes a pending invitation.
    /// </summary>
    [HttpDelete("{invitationId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> RevokeAsync(Guid invitationId, CancellationToken cancellationToken)
    {
        await using IDbContextTransaction transaction =
            await unitOfWork.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        if (!invitationRepository.TryGetById(invitationId, out Invitation? invitation))
        {
            await transaction.RollbackAsync(cancellationToken);
            return NotFound();
        }
        User? actor = currentUserAccessor.GetCurrentUser();
        if (actor == null)
        {
            await transaction.RollbackAsync(cancellationToken);
            return new StatusCodeResult(StatusCodes.Status403Forbidden);
        }
        if (!userManagementService.TryRevokeInvitation(
            actor,
            invitation,
            timeProvider.GetUtcNow().UtcDateTime,
            out IEnumerable<UserManagementError> errors))
        {
            await transaction.RollbackAsync(cancellationToken);
            return UserManagementErrorHelper.ToActionResult("Unable to revoke the invitation.", errors);
        }

        await unitOfWork.SaveChangesAsync();
        await transaction.CommitAsync(cancellationToken);
        return NoContent();
    }
}
