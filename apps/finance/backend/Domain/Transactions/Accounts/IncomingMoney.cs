namespace Domain.Transactions.Accounts;

/// <summary>
/// What money arriving in a tracked account is, which its source and destinations can't tell apart
/// </summary>
public enum IncomingMoney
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
