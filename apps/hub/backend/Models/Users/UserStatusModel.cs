namespace Models.Users;

/// <summary>
/// Whether a user may sign in, in the REST API.
/// </summary>
public enum UserStatusModel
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
