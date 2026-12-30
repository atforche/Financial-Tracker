namespace Domain.Users;

/// <summary>
/// Audit record for a user or invitation administration operation.
/// </summary>
public sealed class UserAdministrationAuditEvent : Entity
{
    /// <summary>
    /// Application user that performed the operation, when applicable.
    /// </summary>
    public Guid? ActorUserId { get; private set; }

    /// <summary>
    /// Indicates that the operation was performed by an explicit system/bootstrap actor.
    /// </summary>
    public bool IsSystemActor { get; private set; }

    /// <summary>
    /// Operation that occurred.
    /// </summary>
    public UserAdministrationAction Action { get; private set; }

    /// <summary>
    /// User affected by the operation, when applicable.
    /// </summary>
    public Guid? TargetUserId { get; private set; }

    /// <summary>
    /// Invitation affected by the operation, when applicable.
    /// </summary>
    public Guid? TargetInvitationId { get; private set; }

    /// <summary>
    /// Role before the operation, when applicable.
    /// </summary>
    public UserRole? PreviousRole { get; private set; }

    /// <summary>
    /// Role after the operation, when applicable.
    /// </summary>
    public UserRole? NewRole { get; private set; }

    /// <summary>
    /// UTC time at which the operation occurred.
    /// </summary>
    public DateTime OccurredAt { get; private set; }

    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    internal UserAdministrationAuditEvent(
        UserAdministrationAction action,
        Guid? actorUserId,
        bool isSystemActor,
        Guid? targetUserId,
        Guid? targetInvitationId,
        UserRole? previousRole,
        UserRole? newRole,
        DateTime occurredAt)
        : base(Guid.NewGuid())
    {
        Action = action;
        ActorUserId = actorUserId;
        IsSystemActor = isSystemActor;
        TargetUserId = targetUserId;
        TargetInvitationId = targetInvitationId;
        PreviousRole = previousRole;
        NewRole = newRole;
        OccurredAt = occurredAt;
    }

    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    private UserAdministrationAuditEvent()
        : base()
    {
    }
}
