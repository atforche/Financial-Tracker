namespace Models.Transactions;

/// <summary>
/// Enum representing the different transaction types exposed by the REST API.
/// </summary>
public enum TransactionTypeModel
{
    /// <summary>
    /// Spending transaction.
    /// </summary>
    Spending,

    /// <summary>
    /// Income transaction.
    /// </summary>
    Income,

    /// <summary>
    /// Money moved between accounts, or in or out of an untracked account
    /// </summary>
    Transfer,

    /// <summary>
    /// Fund transaction.
    /// </summary>
    Fund,

    /// <summary>
    /// Refund transaction.
    /// </summary>
    Refund,

    /// <summary>
    /// Balance adjustment.
    /// </summary>
    BalanceAdjustment,
}
