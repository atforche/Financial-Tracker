namespace Domain.Users;

/// <summary>
/// Persistence operations for the audit log.
/// </summary>
public interface IAuditEventRepository
{
    /// <summary>
    /// Gets every audit event, newest first.
    /// </summary>
    IReadOnlyCollection<AuditEvent> GetAll();

    /// <summary>
    /// Adds an audit event to the current unit of work.
    /// </summary>
    void Add(AuditEvent auditEvent);
}
