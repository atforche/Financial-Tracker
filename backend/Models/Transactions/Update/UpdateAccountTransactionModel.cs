using Models.Transactions.Create;

namespace Models.Transactions.Update;

/// <summary>
/// Model representing a request to update an account transaction
/// </summary>
public sealed class UpdateAccountTransactionModel : UpdateTransactionModel
{
    /// <summary>
    /// Details for the account transaction
    /// </summary>
    public required CreateAccountTransactionDetailsModel Details { get; init; }
}
