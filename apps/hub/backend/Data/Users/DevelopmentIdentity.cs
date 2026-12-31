namespace Data.Users;

/// <summary>
/// One development identity: an administrator with full access, or a member with the given kind of role.
/// </summary>
/// <param name="Subject">Fixed Google subject of the identity.</param>
/// <param name="DisplayName">Name shown on the development sign-in page.</param>
/// <param name="IsAdministrator">Whether the identity is an administrator.</param>
/// <param name="ReadOnly">Whether the identity gets each app's read-only role, and no grant where there is none.</param>
public sealed record DevelopmentIdentity(string Subject, string DisplayName, bool IsAdministrator, bool ReadOnly);
