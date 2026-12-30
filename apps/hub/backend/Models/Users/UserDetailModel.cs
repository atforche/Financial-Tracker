using Models.Activity;

namespace Models.Users;

/// <summary>
/// One user, with their recent activity.
/// </summary>
public sealed class UserDetailModel
{
    /// <summary>
    /// The user.
    /// </summary>
    public required UserModel User { get; init; }

    /// <summary>
    /// The most recent audit events by or about the user, newest first.
    /// </summary>
    public required IReadOnlyCollection<AuditEventModel> Activity { get; init; }
}
