namespace Models.Transactions;

/// <summary>
/// Enum representing another side for an account transaction whose money has no real account or location there
/// </summary>
public enum BuiltInPartyModel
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
