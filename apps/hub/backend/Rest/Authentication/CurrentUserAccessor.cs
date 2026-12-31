using Domain.Users;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Rest.Authentication;

/// <summary>
/// Request-local current user resolver.
/// </summary>
internal sealed class CurrentUserAccessor(IHttpContextAccessor httpContextAccessor, IUserRepository userRepository)
    : ICurrentUserAccessor
{
    private static readonly object UserCacheKey = new();
    private static readonly object MissingUser = new();

    /// <inheritdoc/>
    public User? GetCurrentUser()
    {
        HttpContext? httpContext = httpContextAccessor.HttpContext;
        if (httpContext == null)
        {
            return null;
        }
        if (httpContext.Items.TryGetValue(UserCacheKey, out object? cachedUser))
        {
            return ReferenceEquals(cachedUser, MissingUser) ? null : (User?)cachedUser;
        }

        User? user = Guid.TryParse(httpContext.User.FindFirst(Claims.Subject)?.Value, out Guid userId)
            && userRepository.TryGetById(userId, out User? found)
            ? found
            : null;
        httpContext.Items[UserCacheKey] = user ?? MissingUser;
        return user;
    }
}
