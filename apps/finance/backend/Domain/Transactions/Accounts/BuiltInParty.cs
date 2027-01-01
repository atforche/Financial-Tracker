namespace Domain.Transactions.Accounts;

/// <summary>
/// Another side for an <see cref="AccountTransaction"/> whose money has no real account or location there
/// </summary>
public enum BuiltInParty
{
    /// <summary>
    /// Interest or dividends earned on the account the money goes to
    /// </summary>
    InterestOrDividends,

    /// <summary>
    /// Cash back earned on a credit card
    /// </summary>
    CashBack,

    /// <summary>
    /// A gift of money
    /// </summary>
    Gift,

    /// <summary>
    /// Fees taken by the institution of the account the money comes from
    /// </summary>
    Fees,
}

/// <summary>
/// Extension methods for <see cref="BuiltInParty"/>
/// </summary>
public static class BuiltInPartyExtensions
{
    /// <summary>
    /// Gets the name to display for a built-in party
    /// </summary>
    public static string GetName(this BuiltInParty party) => party switch
    {
        BuiltInParty.InterestOrDividends => "Interest or dividends",
        BuiltInParty.CashBack => "Cash back",
        BuiltInParty.Gift => "Gift",
        BuiltInParty.Fees => "Fees",
        _ => throw new ArgumentOutOfRangeException(nameof(party), party, null),
    };
}
