namespace Models.Transactions.Create;

/// <summary>
/// Model representing a request to create an account transaction
/// </summary>
public sealed class CreateAccountTransactionModel : CreateTransactionModel
{
    /// <summary>
    /// Details for the account transaction
    /// </summary>
    public required CreateAccountTransactionDetailsModel Details { get; init; }
}
