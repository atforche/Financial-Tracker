using Domain.Users;
using Models;
using Models.Activity;

namespace Rest.Activity;

/// <summary>
/// Converts audit events to and from REST API models.
/// </summary>
internal static class AuditEventConverter
{
    /// <summary>
    /// Converts an audit event to its REST representation.
    /// </summary>
    internal static AuditEventModel ToModel(AuditEvent auditEvent) => new()
    {
        Id = auditEvent.Id,
        OccurredAt = auditEvent.OccurredAt,
        ActorUserId = auditEvent.ActorUserId,
        Action = ToModel(auditEvent.Action),
        TargetUserId = auditEvent.TargetUserId,
        TargetInvitationId = auditEvent.TargetInvitationId,
        AppId = auditEvent.AppId,
        PreviousValue = auditEvent.PreviousValue,
        NewValue = auditEvent.NewValue,
    };

    /// <summary>
    /// Converts a collection of audit events to a REST collection.
    /// </summary>
    internal static CollectionModel<AuditEventModel> ToModel(IReadOnlyCollection<AuditEvent> auditEvents) => new()
    {
        Items = auditEvents.Select(ToModel).ToList(),
        TotalCount = auditEvents.Count,
    };

    /// <summary>
    /// Converts an audit action to its REST representation.
    /// </summary>
    private static AuditActionModel ToModel(AuditAction action) => action switch
    {
        AuditAction.InvitationCreated => AuditActionModel.InvitationCreated,
        AuditAction.InvitationRevoked => AuditActionModel.InvitationRevoked,
        AuditAction.InvitationAccepted => AuditActionModel.InvitationAccepted,
        AuditAction.GrantAdded => AuditActionModel.GrantAdded,
        AuditAction.GrantRoleChanged => AuditActionModel.GrantRoleChanged,
        AuditAction.GrantRemoved => AuditActionModel.GrantRemoved,
        AuditAction.AdministratorAdded => AuditActionModel.AdministratorAdded,
        AuditAction.AdministratorRemoved => AuditActionModel.AdministratorRemoved,
        AuditAction.UserDisabled => AuditActionModel.UserDisabled,
        AuditAction.UserEnabled => AuditActionModel.UserEnabled,
        AuditAction.DevelopmentUserBootstrapped => AuditActionModel.DevelopmentUserBootstrapped,
        _ => throw new InvalidOperationException($"Unrecognized audit action: {action}"),
    };

    /// <summary>
    /// Converts an optional REST audit action to a domain audit action.
    /// </summary>
    internal static AuditAction? ToDomain(AuditActionModel? action) => action switch
    {
        null => null,
        AuditActionModel.InvitationCreated => AuditAction.InvitationCreated,
        AuditActionModel.InvitationRevoked => AuditAction.InvitationRevoked,
        AuditActionModel.InvitationAccepted => AuditAction.InvitationAccepted,
        AuditActionModel.GrantAdded => AuditAction.GrantAdded,
        AuditActionModel.GrantRoleChanged => AuditAction.GrantRoleChanged,
        AuditActionModel.GrantRemoved => AuditAction.GrantRemoved,
        AuditActionModel.AdministratorAdded => AuditAction.AdministratorAdded,
        AuditActionModel.AdministratorRemoved => AuditAction.AdministratorRemoved,
        AuditActionModel.UserDisabled => AuditAction.UserDisabled,
        AuditActionModel.UserEnabled => AuditAction.UserEnabled,
        AuditActionModel.DevelopmentUserBootstrapped => AuditAction.DevelopmentUserBootstrapped,
        _ => throw new InvalidOperationException($"Unrecognized audit action: {action}"),
    };
}
