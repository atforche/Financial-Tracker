namespace Domain.Users;

/// <summary>
/// Whether a user may sign in.
/// </summary>
public enum UserStatus
{
    /// <summary>
    /// The user may sign in.
    /// </summary>
    Active,

    /// <summary>
    /// The user may not sign in.
    /// </summary>
    Disabled,
}
