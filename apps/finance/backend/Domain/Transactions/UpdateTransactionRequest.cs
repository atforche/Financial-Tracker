namespace Domain.Transactions;

/// <summary>
/// Abstract record representing a request to update a <see cref="Transaction"/>
/// </summary>
public abstract record UpdateTransactionRequest
{
    /// <summary>
    /// Date for the Transaction
    /// </summary>
    public required DateOnly TransactionDate { get; init; }

    /// <summary>
    /// Optional note for the Transaction
    /// </summary>
    public string? Note { get; init; }

    /// <summary>
    /// Amount for the Transaction
    /// </summary>
    public required decimal Amount { get; init; }
}
