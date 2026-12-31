namespace Models.Users;

/// <summary>
/// Request to add or remove a user's administrator flag.
/// </summary>
public sealed class SetAdministratorModel
{
    /// <summary>
    /// Whether the user is an administrator.
    /// </summary>
    public required bool IsAdministrator { get; init; }
}
