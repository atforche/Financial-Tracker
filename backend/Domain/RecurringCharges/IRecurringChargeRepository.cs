using System.Diagnostics.CodeAnalysis;
using Domain.Accounts;
using Domain.Funds;
using Domain.Transactions;

namespace Domain.RecurringCharges;

/// <summary>
/// Interface representing methods to interact with a collection of <see cref="RecurringCharge"/>
/// </summary>
public interface IRecurringChargeRepository
{
    /// <summary>
    /// Attempts to get the Recurring Charge with the specified ID
    /// </summary>
    bool TryGetById(Guid id, [NotNullWhen(true)] out RecurringCharge? recurringCharge);

    /// <summary>
    /// Checks if any Recurring Charges are usually paid from the specified Account
    /// </summary>
    bool DoAnyExistForAccount(AccountId accountId);

    /// <summary>
    /// Checks if any Recurring Charges are usually paid for by the specified Fund
    /// </summary>
    bool DoAnyExistForFund(FundId fundId);

    /// <summary>
    /// Gets the due dates of the specified Recurring Charge that Transactions are linked to, other than the specified one
    /// </summary>
    IReadOnlyCollection<DateOnly> GetPaidDates(RecurringChargeId recurringChargeId, TransactionId? exceptTransactionId = null);

    /// <summary>
    /// Adds the provided Recurring Charge to the repository
    /// </summary>
    void Add(RecurringCharge recurringCharge);

    /// <summary>
    /// Deletes the provided Recurring Charge from the repository, and the links that Transactions have to it
    /// </summary>
    void Delete(RecurringCharge recurringCharge);
}
