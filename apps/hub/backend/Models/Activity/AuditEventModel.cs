namespace Models.Activity;

/// <summary>
/// One entry in the audit log.
/// </summary>
public sealed class AuditEventModel
{
    /// <summary>
    /// Event identifier.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// UTC time of the change.
    /// </summary>
    public required DateTime OccurredAt { get; init; }

    /// <summary>
    /// User who made the change, or null when the system made it.
    /// </summary>
    public required Guid? ActorUserId { get; init; }

    /// <summary>
    /// The change.
    /// </summary>
    public required AuditActionModel Action { get; init; }

    /// <summary>
    /// User the change affected.
    /// </summary>
    public required Guid? TargetUserId { get; init; }

    /// <summary>
    /// Invitation the change affected.
    /// </summary>
    public required Guid? TargetInvitationId { get; init; }

    /// <summary>
    /// App the change concerned.
    /// </summary>
    public required string? AppId { get; init; }

    /// <summary>
    /// Value before the change, such as the previous role.
    /// </summary>
    public required string? PreviousValue { get; init; }

    /// <summary>
    /// Value after the change, such as the new role.
    /// </summary>
    public required string? NewValue { get; init; }
}
