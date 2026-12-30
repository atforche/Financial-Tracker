namespace Models.Transactions;

/// <summary>
/// Enum representing what money arriving in a tracked account is
/// </summary>
public enum IncomingMoneyModel
{
    /// <summary>
    /// New money
    /// </summary>
    Income,

    /// <summary>
    /// Money coming back from earlier spending
    /// </summary>
    Refund,
}
