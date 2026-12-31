using System.Diagnostics.CodeAnalysis;
using Domain.Apps;

namespace Domain.Users;

/// <summary>
/// Owns the rules for users, their grants, invitations, and the audit log.
/// </summary>
public sealed class UserManagementService(
    IUserRepository userRepository,
    IInvitationRepository invitationRepository,
    IAuditEventRepository auditEventRepository,
    IAppCatalog appCatalog)
{
    /// <summary>
    /// The only message shown when a sign-in is refused, so that it reveals nothing about which check failed.
    /// </summary>
    public const string SignInRefusedMessage = "The authenticated identity could not be provisioned.";

    private static readonly UserManagementError SignInRefused =
        new(UserManagementErrorKind.Forbidden, null, SignInRefusedMessage);

    /// <summary>
    /// Creates an invitation on behalf of an active administrator.
    /// </summary>
    public bool TryCreateInvitation(
        User actor,
        string? email,
        bool isAdministrator,
        IReadOnlyCollection<InvitationGrant> grants,
        DateTime? expiresAt,
        DateTime now,
        [NotNullWhen(true)] out Invitation? invitation,
        out IEnumerable<UserManagementError> errors)
    {
        invitation = null;
        List<UserManagementError> errorList = [.. ValidateAdministrator(actor)];
        if (!TryNormalizeEmail(email, out string displayEmail, out string normalizedEmail, out UserManagementError? emailError))
        {
            errorList.Add(emailError);
        }
        errorList.AddRange(ValidateGrants(grants));
        if (expiresAt.HasValue && expiresAt.Value <= now)
        {
            errorList.Add(new UserManagementError(
                UserManagementErrorKind.Validation,
                nameof(expiresAt),
                "The invitation expiration must be in the future."));
        }
        errors = errorList;
        if (errorList.Count > 0)
        {
            return false;
        }

        if (invitationRepository.GetPendingByNormalizedEmail(normalizedEmail) != null)
        {
            errors = [new UserManagementError(
                UserManagementErrorKind.Conflict,
                nameof(email),
                "A pending invitation already exists for this email address.")];
            return false;
        }
        if (userRepository.GetByNormalizedEmail(normalizedEmail) != null)
        {
            errors = [new UserManagementError(
                UserManagementErrorKind.Conflict,
                nameof(email),
                "A user with this email address already exists.")];
            return false;
        }

        invitation = new Invitation(displayEmail, normalizedEmail, isAdministrator, grants, expiresAt, actor.Id, now);
        invitationRepository.Add(invitation);
        AddAudit(AuditAction.InvitationCreated, actor, null, invitation, null, null, null, now);
        return true;
    }

    /// <summary>
    /// Ensures an administrator invitation exists while the suite has no active administrator.
    /// </summary>
    public bool TryCreateBootstrapInvitation(
        string? email,
        DateTime now,
        out Invitation? invitation,
        out IEnumerable<UserManagementError> errors)
    {
        invitation = null;
        errors = [];
        if (userRepository.GetActiveAdministratorCount() > 0)
        {
            return true;
        }
        if (!TryNormalizeEmail(email, out string displayEmail, out string normalizedEmail, out UserManagementError? emailError))
        {
            errors = [emailError];
            return false;
        }
        Invitation? pendingInvitation = invitationRepository.GetAll()
            .FirstOrDefault(candidate => candidate.Status == InvitationStatus.Pending && candidate.IsAdministrator);
        if (pendingInvitation != null)
        {
            if (pendingInvitation.NormalizedEmail == normalizedEmail)
            {
                return true;
            }
            errors = [new UserManagementError(
                UserManagementErrorKind.Conflict,
                nameof(email),
                "A bootstrap administrator invitation is already pending for a different email address.")];
            return false;
        }

        invitation = new Invitation(displayEmail, normalizedEmail, true, [], null, null, now);
        invitationRepository.Add(invitation);
        AddAudit(AuditAction.InvitationCreated, null, null, invitation, null, null, null, now);
        return true;
    }

    /// <summary>
    /// Resolves a Google identity to a user, accepting a matching invitation at a first sign-in.
    /// </summary>
    public bool TryResolveIdentity(
        string? googleSubject,
        string? email,
        bool emailVerified,
        string? displayName,
        DateTime now,
        out User? user,
        out IEnumerable<UserManagementError> errors)
    {
        user = null;
        errors = [SignInRefused];
        if (string.IsNullOrWhiteSpace(googleSubject) || googleSubject.Trim().Length > 255 || !emailVerified
            || !TryNormalizeEmail(email, out string displayEmail, out string normalizedEmail, out _))
        {
            return false;
        }

        string subject = googleSubject.Trim();
        User? emailOwner = userRepository.GetByNormalizedEmail(normalizedEmail);
        User? existingUser = userRepository.GetByGoogleSubject(subject);
        if (existingUser != null)
        {
            if (existingUser.Status == UserStatus.Disabled || (emailOwner != null && emailOwner.Id != existingUser.Id))
            {
                return false;
            }
            existingUser.RefreshProviderProfile(displayEmail, normalizedEmail, displayName, now);
            user = existingUser;
            errors = [];
            return true;
        }

        Invitation? invitation = invitationRepository.GetPendingByNormalizedEmail(normalizedEmail);
        if (emailOwner != null || invitation == null || !invitation.IsAcceptable(now))
        {
            return false;
        }

        User newUser = new(subject, displayEmail, normalizedEmail, displayName, invitation.IsAdministrator, now);
        foreach (InvitationGrant grant in invitation.Grants)
        {
            newUser.SetGrant(grant.AppId, grant.Role, now, null);
        }
        userRepository.Add(newUser);
        if (!invitationRepository.TryClaimPending(invitation, now))
        {
            return false;
        }
        invitation.Accept(newUser.Id, now);
        AddAudit(AuditAction.InvitationAccepted, newUser, newUser, invitation, null, null, null, now);
        user = newUser;
        errors = [];
        return true;
    }

    /// <summary>
    /// Revokes a pending invitation on behalf of an active administrator.
    /// </summary>
    public bool TryRevokeInvitation(
        User actor,
        Invitation invitation,
        DateTime now,
        out IEnumerable<UserManagementError> errors)
    {
        ArgumentNullException.ThrowIfNull(invitation);
        List<UserManagementError> errorList = [.. ValidateAdministrator(actor)];
        if (invitation.Status != InvitationStatus.Pending)
        {
            errorList.Add(Conflict("Only a pending invitation can be revoked."));
        }
        errors = errorList;
        if (errorList.Count > 0)
        {
            return false;
        }

        invitation.Revoke(actor.Id, now);
        AddAudit(AuditAction.InvitationRevoked, actor, null, invitation, null, null, null, now);
        return true;
    }

    /// <summary>
    /// Grants a user an app, or changes their role in it.
    /// </summary>
    public bool TrySetGrant(
        User actor,
        User target,
        string? appId,
        string? role,
        DateTime now,
        out IEnumerable<UserManagementError> errors)
    {
        ArgumentNullException.ThrowIfNull(target);
        List<UserManagementError> errorList = [.. ValidateAdministrator(actor)];
        errorList.AddRange(ValidateGrant(appId, role));
        AppGrant? existingGrant = appId == null ? null : target.GetGrant(appId);
        if (existingGrant != null && existingGrant.Role == role)
        {
            errorList.Add(Conflict("The user already has this role in the app."));
        }
        errors = errorList;
        if (errorList.Count > 0)
        {
            return false;
        }

        string? previousRole = existingGrant?.Role;
        target.SetGrant(appId!, role!, now, actor.Id);
        AddAudit(
            previousRole == null ? AuditAction.GrantAdded : AuditAction.GrantRoleChanged,
            actor,
            target,
            null,
            appId,
            previousRole,
            role,
            now);
        return true;
    }

    /// <summary>
    /// Removes a user's access to an app.
    /// </summary>
    public bool TryRemoveGrant(
        User actor,
        User target,
        string appId,
        DateTime now,
        out IEnumerable<UserManagementError> errors)
    {
        ArgumentNullException.ThrowIfNull(target);
        List<UserManagementError> errorList = [.. ValidateAdministrator(actor)];
        AppGrant? grant = target.GetGrant(appId);
        if (grant == null)
        {
            errorList.Add(Conflict("The user has no access to this app."));
        }
        errors = errorList;
        if (errorList.Count > 0)
        {
            return false;
        }

        target.RemoveGrant(grant!, now);
        AddAudit(AuditAction.GrantRemoved, actor, target, null, appId, grant!.Role, null, now);
        return true;
    }

    /// <summary>
    /// Adds or removes a user's administrator flag, keeping at least one active administrator.
    /// </summary>
    public bool TrySetAdministrator(
        User actor,
        User target,
        bool isAdministrator,
        DateTime now,
        out IEnumerable<UserManagementError> errors)
    {
        ArgumentNullException.ThrowIfNull(target);
        List<UserManagementError> errorList = [.. ValidateAdministrator(actor)];
        if (target.IsAdministrator == isAdministrator)
        {
            errorList.Add(Conflict(isAdministrator
                ? "The user is already an administrator."
                : "The user is not an administrator."));
        }
        else if (!isAdministrator && IsFinalActiveAdministrator(target))
        {
            errorList.Add(Conflict("The final active administrator cannot stop being an administrator."));
        }
        errors = errorList;
        if (errorList.Count > 0)
        {
            return false;
        }

        target.SetAdministrator(isAdministrator, now);
        AddAudit(
            isAdministrator ? AuditAction.AdministratorAdded : AuditAction.AdministratorRemoved,
            actor,
            target,
            null,
            null,
            null,
            null,
            now);
        return true;
    }

    /// <summary>
    /// Disables a user, keeping at least one active administrator.
    /// </summary>
    public bool TryDisable(User actor, User target, DateTime now, out IEnumerable<UserManagementError> errors)
    {
        ArgumentNullException.ThrowIfNull(target);
        List<UserManagementError> errorList = [.. ValidateAdministrator(actor)];
        if (target.Status == UserStatus.Disabled)
        {
            errorList.Add(Conflict("The user is already disabled."));
        }
        else if (IsFinalActiveAdministrator(target))
        {
            errorList.Add(Conflict("The final active administrator cannot be disabled."));
        }
        errors = errorList;
        if (errorList.Count > 0)
        {
            return false;
        }

        target.Disable(now);
        AddAudit(AuditAction.UserDisabled, actor, target, null, null, null, null, now);
        return true;
    }

    /// <summary>
    /// Enables a disabled user.
    /// </summary>
    public bool TryEnable(User actor, User target, DateTime now, out IEnumerable<UserManagementError> errors)
    {
        ArgumentNullException.ThrowIfNull(target);
        List<UserManagementError> errorList = [.. ValidateAdministrator(actor)];
        if (target.Status == UserStatus.Active)
        {
            errorList.Add(Conflict("The user is already active."));
        }
        errors = errorList;
        if (errorList.Count > 0)
        {
            return false;
        }

        target.Enable(now);
        AddAudit(AuditAction.UserEnabled, actor, target, null, null, null, null, now);
        return true;
    }

    /// <summary>
    /// Determines whether a user is the only active administrator left.
    /// </summary>
    private bool IsFinalActiveAdministrator(User user) => user.IsAdministrator
        && user.Status == UserStatus.Active
        && userRepository.GetActiveAdministratorCount() <= 1;

    /// <summary>
    /// Validates that the actor is an active administrator.
    /// </summary>
    private static IEnumerable<UserManagementError> ValidateAdministrator(User actor)
    {
        ArgumentNullException.ThrowIfNull(actor);
        return actor.Status != UserStatus.Active || !actor.IsAdministrator
            ? [new UserManagementError(
                UserManagementErrorKind.Forbidden,
                null,
                "An active administrator is required for this operation.")]
            : [];
    }

    /// <summary>
    /// Validates the grants requested for an invitation.
    /// </summary>
    private IEnumerable<UserManagementError> ValidateGrants(IReadOnlyCollection<InvitationGrant> grants)
    {
        ArgumentNullException.ThrowIfNull(grants);
        IEnumerable<UserManagementError> errors = grants.SelectMany(grant => ValidateGrant(grant.AppId, grant.Role));
        return grants.Select(grant => grant.AppId).Distinct(StringComparer.Ordinal).Count() == grants.Count
            ? errors
            : errors.Append(new UserManagementError(
                UserManagementErrorKind.Validation,
                nameof(grants),
                "An app can be granted only once."));
    }

    /// <summary>
    /// Validates that an app exists and that a role is one of its roles.
    /// </summary>
    private IEnumerable<UserManagementError> ValidateGrant(string? appId, string? role)
    {
        if (!appCatalog.TryGet(appId, out App? app))
        {
            return [new UserManagementError(UserManagementErrorKind.Validation, nameof(appId), "The app does not exist.")];
        }
        return app.HasRole(role)
            ? []
            : [new UserManagementError(UserManagementErrorKind.Validation, nameof(role), "The role is not one of the app's roles.")];
    }

    /// <summary>
    /// Creates a conflict error that concerns the whole request.
    /// </summary>
    private static UserManagementError Conflict(string message) =>
        new(UserManagementErrorKind.Conflict, null, message);

    /// <summary>
    /// Normalizes and validates an email address.
    /// </summary>
    private static bool TryNormalizeEmail(
        string? email,
        out string displayEmail,
        out string normalizedEmail,
        [NotNullWhen(false)] out UserManagementError? error)
    {
        if (UserEmail.TryNormalize(email, out string? validDisplayEmail, out string? validNormalizedEmail))
        {
            displayEmail = validDisplayEmail!;
            normalizedEmail = validNormalizedEmail!;
            error = null;
            return true;
        }

        displayEmail = "";
        normalizedEmail = "";
        error = new UserManagementError(UserManagementErrorKind.Validation, "email", "A valid email address is required.");
        return false;
    }

    /// <summary>
    /// Adds an event to the audit log.
    /// </summary>
    private void AddAudit(
        AuditAction action,
        User? actor,
        User? targetUser,
        Invitation? targetInvitation,
        string? appId,
        string? previousValue,
        string? newValue,
        DateTime occurredAt) =>
        auditEventRepository.Add(new AuditEvent(
            action,
            actor?.Id,
            targetUser?.Id,
            targetInvitation?.Id,
            appId,
            previousValue,
            newValue,
            occurredAt));
}
