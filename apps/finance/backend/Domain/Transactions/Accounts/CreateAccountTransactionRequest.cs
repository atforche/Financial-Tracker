namespace Domain.Transactions.Accounts;

/// <summary>
/// Record representing a request to create a <see cref="AccountTransaction"/>
/// </summary>
public record CreateAccountTransactionRequest : CreateTransactionRequest
{
    /// <summary>
    /// Details for the account transaction
    /// </summary>
    public required AccountTransactionDetails Details { get; init; }
}
