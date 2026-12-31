namespace Models.Users;

/// <summary>
/// A user's role in the Financial Tracker.
/// </summary>
public enum UserRoleModel
{
    /// <summary>
    /// May read and change the user's finances.
    /// </summary>
    Standard,

    /// <summary>
    /// May only read the user's finances.
    /// </summary>
    ReadOnly,
}
