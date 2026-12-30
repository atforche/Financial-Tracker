namespace Domain.Transactions.Accounts;

/// <summary>
/// Record representing a request to update a <see cref="AccountTransaction"/>
/// </summary>
public record UpdateAccountTransactionRequest : UpdateTransactionRequest
{
    /// <summary>
    /// Details for the account transaction
    /// </summary>
    public required AccountTransactionDetails Details { get; init; }
}
