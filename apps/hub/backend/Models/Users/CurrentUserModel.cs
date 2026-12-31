using Models.Apps;

namespace Models.Users;

/// <summary>
/// The signed-in user and the apps they may use, for the launcher's home page.
/// </summary>
public sealed class CurrentUserModel
{
    /// <summary>
    /// The signed-in user.
    /// </summary>
    public required UserModel User { get; init; }

    /// <summary>
    /// The apps the user may use, with their role in each.
    /// </summary>
    public required IReadOnlyCollection<UserAppModel> Apps { get; init; }
}
