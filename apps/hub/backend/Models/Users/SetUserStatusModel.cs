namespace Models.Users;

/// <summary>
/// Request to disable or enable a user.
/// </summary>
public sealed class SetUserStatusModel
{
    /// <summary>
    /// The new status.
    /// </summary>
    public UserStatusModel? Status { get; init; }
}
