using Models.Users;
using Rest.Authentication;
using Shared.Authentication;

namespace Rest.Users;

/// <summary>
/// Converts the hub's description of a user to the Financial Tracker's model.
/// </summary>
internal static class UserConverter
{
    /// <summary>
    /// Converts the signed-in user to a model. The active-user policy has already checked the role.
    /// </summary>
    internal static CurrentUserModel ToModel(HubUser user) => new()
    {
        Id = user.Id,
        Name = user.Name,
        Email = user.Email,
        Role = user.Role == FinanceRoles.Standard ? UserRoleModel.Standard : UserRoleModel.ReadOnly,
    };
}
