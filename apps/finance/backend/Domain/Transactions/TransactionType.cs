namespace Domain.Transactions;

/// <summary>
/// Enum representing the different Transaction types
/// </summary>
public enum TransactionType
{
    /// <summary>
    /// Spending Transaction
    /// </summary>
    Spending,

    /// <summary>
    /// Income Transaction
    /// </summary>
    Income,

    /// <summary>
    /// Money moved between accounts, or in or out of an untracked account
    /// </summary>
    Transfer,

    /// <summary>
    /// Fund Transaction
    /// </summary>
    Fund,

    /// <summary>
    /// Refund Transaction
    /// </summary>
    Refund,

    /// <summary>
    /// Balance Adjustment
    /// </summary>
    BalanceAdjustment,
}
