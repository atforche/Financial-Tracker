using System.Data;
using Data;
using Domain.Apps;
using Domain.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore.Storage;
using Models;
using Models.Apps;
using Models.Users;
using Rest.Activity;
using Rest.Apps;
using Rest.Authentication;

namespace Rest.Users;

/// <summary>
/// Exposes the current user to the launcher, and user management to administrators.
/// </summary>
[ApiController]
[Route("/users")]
public sealed class UserController(
    UnitOfWork unitOfWork,
    IUserRepository userRepository,
    IAuditEventRepository auditEventRepository,
    IAppCatalog appCatalog,
    UserManagementService userManagementService,
    ICurrentUserAccessor currentUserAccessor,
    TimeProvider timeProvider) : ControllerBase
{
    /// <summary>
    /// How many recent audit events the user page shows.
    /// </summary>
    public const int RecentActivityCount = 50;

    /// <summary>
    /// Gets the signed-in user and the apps they may use, for the launcher's home page.
    /// </summary>
    [HttpGet("me")]
    [Authorize(Policy = UserAuthorizationPolicies.ActiveUser)]
    [ProducesResponseType(typeof(CurrentUserModel), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public IActionResult GetCurrentUser()
    {
        User? user = currentUserAccessor.GetCurrentUser();
        if (user == null)
        {
            return new StatusCodeResult(StatusCodes.Status403Forbidden);
        }
        List<UserAppModel> apps = [];
        foreach (AppGrant grant in user.Grants.OrderBy(grant => grant.AppId, StringComparer.Ordinal))
        {
            if (appCatalog.TryGet(grant.AppId, out App? app))
            {
                apps.Add(new UserAppModel { App = AppConverter.ToModel(app), Role = grant.Role });
            }
        }
        return Ok(new CurrentUserModel { User = UserConverter.ToModel(user), Apps = apps });
    }

    /// <summary>
    /// Lists every user.
    /// </summary>
    [HttpGet("")]
    [Authorize(Policy = UserAuthorizationPolicies.Administrator)]
    [ProducesResponseType(typeof(CollectionModel<UserModel>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public ActionResult<CollectionModel<UserModel>> GetMany() => Ok(UserConverter.ToModel(userRepository.GetAll()));

    /// <summary>
    /// Gets one user, with their recent activity.
    /// </summary>
    [HttpGet("{userId:guid}")]
    [Authorize(Policy = UserAuthorizationPolicies.Administrator)]
    [ProducesResponseType(typeof(UserDetailModel), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public IActionResult Get(Guid userId)
    {
        if (!userRepository.TryGetById(userId, out User? user))
        {
            return NotFound();
        }
        return Ok(new UserDetailModel
        {
            User = UserConverter.ToModel(user),
            Activity = auditEventRepository.GetAll()
                .Where(auditEvent => auditEvent.TargetUserId == userId || auditEvent.ActorUserId == userId)
                .Take(RecentActivityCount)
                .Select(AuditEventConverter.ToModel)
                .ToList(),
        });
    }

    /// <summary>
    /// Grants a user an app, or changes their role in it.
    /// </summary>
    [HttpPut("{userId:guid}/grants/{appId}")]
    [Authorize(Policy = UserAuthorizationPolicies.Administrator)]
    [ProducesResponseType(typeof(UserModel), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public Task<IActionResult> SetGrantAsync(Guid userId, string appId, SetGrantModel? request, CancellationToken cancellationToken) =>
        ChangeAsync(
            userId,
            "Unable to grant the app.",
            (actor, target, now, out errors) => userManagementService.TrySetGrant(actor, target, appId, request?.Role, now, out errors),
            cancellationToken);

    /// <summary>
    /// Removes a user's access to an app.
    /// </summary>
    [HttpDelete("{userId:guid}/grants/{appId}")]
    [Authorize(Policy = UserAuthorizationPolicies.Administrator)]
    [ProducesResponseType(typeof(UserModel), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public Task<IActionResult> RemoveGrantAsync(Guid userId, string appId, CancellationToken cancellationToken) =>
        ChangeAsync(
            userId,
            "Unable to remove the app.",
            (actor, target, now, out errors) => userManagementService.TryRemoveGrant(actor, target, appId, now, out errors),
            cancellationToken);

    /// <summary>
    /// Adds or removes a user's administrator flag.
    /// </summary>
    [HttpPut("{userId:guid}/administrator")]
    [Authorize(Policy = UserAuthorizationPolicies.Administrator)]
    [ProducesResponseType(typeof(UserModel), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public Task<IActionResult> SetAdministratorAsync(Guid userId, SetAdministratorModel request, CancellationToken cancellationToken) =>
        ChangeAsync(
            userId,
            "Unable to change the administrator flag.",
            (actor, target, now, out errors) =>
                userManagementService.TrySetAdministrator(actor, target, request.IsAdministrator, now, out errors),
            cancellationToken);

    /// <summary>
    /// Disables or enables a user.
    /// </summary>
    [HttpPut("{userId:guid}/status")]
    [Authorize(Policy = UserAuthorizationPolicies.Administrator)]
    [ProducesResponseType(typeof(UserModel), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public Task<IActionResult> SetStatusAsync(Guid userId, SetUserStatusModel? request, CancellationToken cancellationToken) =>
        ChangeAsync(
            userId,
            "Unable to change the user's status.",
            (actor, target, now, out errors) =>
            {
                switch (request?.Status)
                {
                    case UserStatusModel.Disabled:
                        return userManagementService.TryDisable(actor, target, now, out errors);
                    case UserStatusModel.Active:
                        return userManagementService.TryEnable(actor, target, now, out errors);
                    default:
                        errors = [UserManagementErrorHelper.InvalidStatus()];
                        return false;
                }
            },
            cancellationToken);

    /// <summary>
    /// Runs a change to one user as the signed-in administrator, in a serialized transaction so that rules such as
    /// keeping one active administrator hold when two changes race.
    /// </summary>
    private async Task<IActionResult> ChangeAsync(Guid userId, string title, UserChange change, CancellationToken cancellationToken)
    {
        await using IDbContextTransaction transaction =
            await unitOfWork.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        if (!userRepository.TryGetById(userId, out User? target))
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
        if (!change(actor, target, timeProvider.GetUtcNow().UtcDateTime, out IEnumerable<UserManagementError> errors))
        {
            await transaction.RollbackAsync(cancellationToken);
            return UserManagementErrorHelper.ToActionResult(title, errors);
        }

        await unitOfWork.SaveChangesAsync();
        await transaction.CommitAsync(cancellationToken);
        return Ok(UserConverter.ToModel(target));
    }
}
