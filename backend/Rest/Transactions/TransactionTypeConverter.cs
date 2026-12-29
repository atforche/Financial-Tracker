using Domain.Transactions;
using Models.Transactions;

namespace Rest.Transactions;

/// <summary>
/// Converter class that handles converting transaction types between domain and REST models.
/// </summary>
internal static class TransactionTypeConverter
{
    /// <summary>
    /// Converts the provided domain transaction type to a REST model transaction type.
    /// </summary>
    public static TransactionTypeModel ToModel(TransactionType transactionType) => transactionType switch
    {
        TransactionType.Spending => TransactionTypeModel.Spending,
        TransactionType.Income => TransactionTypeModel.Income,
        TransactionType.Transfer => TransactionTypeModel.Transfer,
        TransactionType.Fund => TransactionTypeModel.Fund,
        TransactionType.Refund => TransactionTypeModel.Refund,
        TransactionType.BalanceAdjustment => TransactionTypeModel.BalanceAdjustment,
        _ => throw new InvalidOperationException($"Unrecognized transaction type: {transactionType}")
    };

    /// <summary>
    /// Converts the provided REST model transaction type to a domain transaction type.
    /// </summary>
    public static TransactionType ToDomain(TransactionTypeModel transactionType) => transactionType switch
    {
        TransactionTypeModel.Spending => TransactionType.Spending,
        TransactionTypeModel.Income => TransactionType.Income,
        TransactionTypeModel.Transfer => TransactionType.Transfer,
        TransactionTypeModel.Fund => TransactionType.Fund,
        TransactionTypeModel.Refund => TransactionType.Refund,
        TransactionTypeModel.BalanceAdjustment => TransactionType.BalanceAdjustment,
        _ => throw new InvalidOperationException($"Unrecognized transaction type: {transactionType}")
    };
}
