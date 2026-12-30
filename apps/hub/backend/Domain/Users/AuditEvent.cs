namespace Domain.Users;

/// <summary>
/// One entry in the audit log of changes to users, grants, and invitations.
/// </summary>
public sealed class AuditEvent
{
    /// <summary>
    /// Identifier for this event.
    /// </summary>
    public Guid Id { get; private set; }

    /// <summary>
    /// UTC time at which the change happened.
    /// </summary>
    public DateTime OccurredAt { get; private set; }

    /// <summary>
    /// User who made the change, or <see langword="null"/> when the system made it.
    /// </summary>
    public Guid? ActorUserId { get; private set; }

    /// <summary>
    /// The change that happened.
    /// </summary>
    public AuditAction Action { get; private set; }

    /// <summary>
    /// User the change affected, when there is one.
    /// </summary>
    public Guid? TargetUserId { get; private set; }

    /// <summary>
    /// Invitation the change affected, when there is one.
    /// </summary>
    public Guid? TargetInvitationId { get; private set; }

    /// <summary>
    /// App the change concerned, when there is one.
    /// </summary>
    public string? AppId { get; private set; }

    /// <summary>
    /// Value before the change, such as the previous role.
    /// </summary>
    public string? PreviousValue { get; private set; }

    /// <summary>
    /// Value after the change, such as the new role.
    /// </summary>
    public string? NewValue { get; private set; }

    /// <summary>
    /// Constructs a new instance of this class.
    /// </summary>
    internal AuditEvent(
        AuditAction action,
        Guid? actorUserId,
        Guid? targetUserId,
        Guid? targetInvitationId,
        string? appId,
        string? previousValue,
        string? newValue,
        DateTime occurredAt)
    {
        Id = Guid.NewGuid();
        Action = action;
        ActorUserId = actorUserId;
        TargetUserId = targetUserId;
        TargetInvitationId = targetInvitationId;
        AppId = appId;
        PreviousValue = previousValue;
        NewValue = newValue;
        OccurredAt = occurredAt;
    }

    /// <summary>
    /// Constructs a new instance of this class for Entity Framework Core.
    /// </summary>
    private AuditEvent()
    {
    }

    /// <summary>
    /// Recreates an audit event imported from another database, keeping its identifier.
    /// </summary>
    internal static AuditEvent Import(Guid id, AuditEvent auditEvent)
    {
        ArgumentNullException.ThrowIfNull(auditEvent);
        auditEvent.Id = id;
        return auditEvent;
    }
}
