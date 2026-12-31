namespace Rest.Authentication;

/// <summary>
/// The roles a user can hold in the Financial Tracker, as the hub's tokens name them.
/// </summary>
internal static class FinanceRoles
{
    /// <summary>
    /// May read and change the user's finances.
    /// </summary>
    internal const string Standard = "standard";

    /// <summary>
    /// May only read the user's finances.
    /// </summary>
    internal const string ReadOnly = "read-only";
}
