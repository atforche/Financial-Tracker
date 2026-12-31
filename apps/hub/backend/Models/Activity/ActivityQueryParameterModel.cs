namespace Models.Activity;

/// <summary>
/// Filters for the audit log. Each one left out matches everything.
/// </summary>
public sealed class ActivityQueryParameterModel
{
    /// <summary>
    /// Only events by or about this user.
    /// </summary>
    public Guid? UserId { get; init; }

    /// <summary>
    /// Only events about this app.
    /// </summary>
    public string? AppId { get; init; }

    /// <summary>
    /// Only events of this kind.
    /// </summary>
    public AuditActionModel? Action { get; init; }
}
