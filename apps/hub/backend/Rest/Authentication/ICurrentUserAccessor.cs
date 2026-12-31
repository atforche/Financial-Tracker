using Domain.Users;

namespace Rest.Authentication;

/// <summary>
/// Resolves and caches the user that the current request's launcher token belongs to.
/// </summary>
public interface ICurrentUserAccessor
{
    /// <summary>
    /// Gets the user the token belongs to, or <see langword="null"/> when there is none.
    /// </summary>
    User? GetCurrentUser();
}
