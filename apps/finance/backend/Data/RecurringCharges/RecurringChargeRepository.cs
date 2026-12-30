using System.Diagnostics.CodeAnalysis;
using Domain.Accounts;
using Domain.Funds;
using Domain.RecurringCharges;
using Domain.Transactions;
using Domain.Transactions.Accounts;
using Microsoft.EntityFrameworkCore;

namespace Data.RecurringCharges;

/// <summary>
/// Repository that allows Recurring Charges to be persisted to the database
/// </summary>
public sealed class RecurringChargeRepository(DatabaseContext databaseContext) : IRecurringChargeRepository
{
    /// <inheritdoc/>
    public bool TryGetById(Guid id, [NotNullWhen(true)] out RecurringCharge? recurringCharge)
    {
        RecurringChargeId recurringChargeId = new(id);
        recurringCharge = databaseContext.RecurringCharges.AsSplitQuery().SingleOrDefault(charge => charge.Id == recurringChargeId);
        return recurringCharge != null;
    }

    /// <inheritdoc/>
    public bool DoAnyExistForAccount(AccountId accountId) =>
        databaseContext.RecurringCharges.Any(charge => charge.Account.Id == accountId
            || charge.Destinations.Any(destination => destination.Account != null && destination.Account.Id == accountId));

    /// <inheritdoc/>
    public bool DoAnyExistForFund(FundId fundId) =>
        databaseContext.RecurringCharges.Any(charge => charge.Destinations.Any(destination => destination.Fund.Id == fundId));

    /// <inheritdoc/>
    public IReadOnlyCollection<DateOnly> GetPaidDates(RecurringChargeId recurringChargeId, TransactionId? exceptTransactionId = null) =>
        databaseContext.Transactions.OfType<AccountTransaction>()
            .Where(transaction => transaction.RecurringChargeId == recurringChargeId && transaction.RecurringChargeDate != null)
            .Select(transaction => new { transaction.Id, Date = transaction.RecurringChargeDate!.Value })
            .AsEnumerable()
            .Where(transaction => transaction.Id != exceptTransactionId)
            .Select(transaction => transaction.Date)
            .ToHashSet();

    /// <inheritdoc/>
    public void Add(RecurringCharge recurringCharge) => databaseContext.Add(recurringCharge);

    /// <inheritdoc/>
    public void Delete(RecurringCharge recurringCharge)
    {
        foreach (AccountTransaction transaction in databaseContext.Transactions.OfType<AccountTransaction>()
            .Where(transaction => transaction.RecurringChargeId == recurringCharge.Id)
            .AsSplitQuery()
            .ToList())
        {
            transaction.UnlinkFromRecurringCharge();
        }
        _ = databaseContext.Remove(recurringCharge);
    }
}
