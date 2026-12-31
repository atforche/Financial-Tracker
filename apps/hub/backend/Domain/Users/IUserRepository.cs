using System.Diagnostics.CodeAnalysis;

namespace Domain.Users;

/// <summary>
/// Persistence operations for users and their grants.
/// </summary>
public interface IUserRepository
{
    /// <summary>
    /// Gets every user.
    /// </summary>
    IReadOnlyCollection<User> GetAll();

    /// <summary>
    /// Attempts to retrieve a user by identifier.
    /// </summary>
    bool TryGetById(Guid id, [NotNullWhen(true)] out User? user);

    /// <summary>
    /// Gets a user by their immutable Google subject.
    /// </summary>
    User? GetByGoogleSubject(string googleSubject);

    /// <summary>
    /// Gets a user by their normalized email address.
    /// </summary>
    User? GetByNormalizedEmail(string normalizedEmail);

    /// <summary>
    /// Gets the number of active administrators.
    /// </summary>
    int GetActiveAdministratorCount();

    /// <summary>
    /// Adds a user to the current unit of work.
    /// </summary>
    void Add(User user);
}
