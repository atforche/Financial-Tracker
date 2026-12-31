namespace Domain.Users;

/// <summary>
/// Category of a user management failure.
/// </summary>
public enum UserManagementErrorKind
{
    /// <summary>
    /// Input does not satisfy the domain rules.
    /// </summary>
    Validation,

    /// <summary>
    /// The change conflicts with the current state.
    /// </summary>
    Conflict,

    /// <summary>
    /// The caller may not make the change.
    /// </summary>
    Forbidden,
}
