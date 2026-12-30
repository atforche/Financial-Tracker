using Domain.Users;

namespace Rest.Users;

/// <summary>
/// A change to one user, made by an administrator: true when it succeeded, with errors otherwise.
/// </summary>
internal delegate bool UserChange(User actor, User target, DateTime now, out IEnumerable<UserManagementError> errors);
