using System.Diagnostics.CodeAnalysis;
using Domain.AccountingPeriods;
using Domain.Accounts;
using Domain.Funds;
using Domain.Transactions.Accounts;

namespace Domain.Transactions;

/// <summary>
/// Interface representing methods to interact with a collection of <see cref="Transaction"/>
/// </summary>
public interface ITransactionRepository
{
    /// <summary>
    /// Gets the next sequence number for the specified transaction date
    /// </summary>
    int GetNextSequenceForDate(DateOnly transactionDate);

    /// <summary>
    /// Checks if any Transactions exist for the specified Account (excluding the initial balance transaction)
    /// </summary>
    bool DoAnyTransactionsExistForAccount(Account account);

    /// <summary>
    /// Checks if any Transactions exist for the specified Accounting Period
    /// </summary>
    bool DoAnyTransactionsExistForAccountingPeriod(AccountingPeriodId accountingPeriodId);

    /// <summary>
    /// Checks if any Transactions exist for the specified Fund
    /// </summary>
    bool DoAnyTransactionsExistForFund(FundId fundId);

    /// <summary>
    /// Gets the Transaction with the specified ID.
    /// </summary>
    Transaction GetById(TransactionId id);

    /// <summary>
    /// Attempts to get the Transaction with the specified ID.
    /// </summary>
    bool TryGetById(Guid id, [NotNullWhen(true)] out Transaction? transaction);

    /// <summary>
    /// Gets the planned Income Transactions in the specified Accounting Period with a Destination that has not posted.
    /// </summary>
    IReadOnlyCollection<AccountTransaction> GetUnpostedPlannedIncome(AccountingPeriodId accountingPeriodId);

    /// <summary>
    /// Adds the provided Transaction to the repository
    /// </summary>
    void Add(Transaction transaction);

    /// <summary>
    /// Deletes the provided Transaction from the repository
    /// </summary>
    void Delete(Transaction transaction);
}
