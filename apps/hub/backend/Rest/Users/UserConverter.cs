using Domain.Users;
using Models;
using Models.Users;

namespace Rest.Users;

/// <summary>
/// Converts users to and from REST API models.
/// </summary>
internal static class UserConverter
{
    /// <summary>
    /// Converts a user to its REST representation.
    /// </summary>
    internal static UserModel ToModel(User user) => new()
    {
        Id = user.Id,
        Email = user.Email,
        DisplayName = user.DisplayName,
        IsAdministrator = user.IsAdministrator,
        Status = ToModel(user.Status),
        CreatedAt = user.CreatedAt,
        LastSignInAt = user.LastSignInAt,
        Grants = user.Grants
            .OrderBy(grant => grant.AppId, StringComparer.Ordinal)
            .Select(grant => new GrantModel { AppId = grant.AppId, Role = grant.Role })
            .ToList(),
    };

    /// <summary>
    /// Converts a collection of users to a REST collection.
    /// </summary>
    internal static CollectionModel<UserModel> ToModel(IReadOnlyCollection<User> users) => new()
    {
        Items = users.Select(ToModel).ToList(),
        TotalCount = users.Count,
    };

    /// <summary>
    /// Converts a user status to its REST representation.
    /// </summary>
    private static UserStatusModel ToModel(UserStatus status) => status switch
    {
        UserStatus.Active => UserStatusModel.Active,
        UserStatus.Disabled => UserStatusModel.Disabled,
        _ => throw new InvalidOperationException($"Unrecognized user status: {status}"),
    };
}
