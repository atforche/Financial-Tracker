using Domain.Users;

namespace Data.Users;

/// <summary>
/// Entity Framework Core repository for the audit log.
/// </summary>
public sealed class AuditEventRepository(DatabaseContext databaseContext) : IAuditEventRepository
{
    /// <inheritdoc/>
    public IReadOnlyCollection<AuditEvent> GetAll() => databaseContext.AuditEvents
        .OrderByDescending(auditEvent => auditEvent.OccurredAt)
        .ThenBy(auditEvent => auditEvent.Id)
        .ToList();

    /// <inheritdoc/>
    public void Add(AuditEvent auditEvent) => databaseContext.Add(auditEvent);
}
