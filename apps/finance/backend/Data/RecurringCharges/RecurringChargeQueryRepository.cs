using Domain.RecurringCharges;
using Domain.RecurringCharges.Queries;
using Domain.Transactions;
using Domain.Transactions.Accounts;
using Microsoft.EntityFrameworkCore;

namespace Data.RecurringCharges;

/// <summary>
/// EF Core queries for Recurring Charges and the spending around them.
/// </summary>
public sealed class RecurringChargeQueryRepository(DatabaseContext databaseContext) : IRecurringChargeQueryRepository
{
    /// <inheritdoc/>
    public async Task<IReadOnlyCollection<RecurringCharge>> GetAllAsync(CancellationToken cancellationToken) =>
        await databaseContext.RecurringCharges.AsNoTracking().AsSplitQuery().ToListAsync(cancellationToken);

    /// <inheritdoc/>
    public async Task<IReadOnlyCollection<RecurringChargePayment>> GetPaymentsAsync(CancellationToken cancellationToken) =>
        (await databaseContext.Transactions.OfType<AccountTransaction>()
            .AsNoTracking()
            .Where(transaction => transaction.RecurringChargeId != null)
            .AsSplitQuery()
            .ToListAsync(cancellationToken))
        .Join(
            await GetAllAsync(cancellationToken),
            transaction => transaction.RecurringChargeId,
            charge => charge.Id,
            (transaction, charge) =>
            {
                IReadOnlyList<decimal>? amounts = transaction.GetAmountsPaidTo(charge.Destinations);
                return new RecurringChargePayment(
                    charge.Id,
                    transaction.RecurringChargeDate ?? transaction.Date,
                    transaction.Id,
                    transaction.Date,
                    amounts?.Sum() ?? transaction.Amount,
                    amounts);
            })
        .ToList();

    /// <inheritdoc/>
    public async Task<IReadOnlyCollection<UnlinkedPayment>> GetUnlinkedPaymentsAsync(DateOnly since, CancellationToken cancellationToken)
    {
        // This can cover years, so it only reads what suggestions need
        var rows = await databaseContext.Transactions.OfType<AccountTransaction>()
            .Where(transaction => transaction.Type == TransactionType.Spending
                && transaction.RecurringChargeId == null
                && transaction.Date >= since
                && transaction.Source.Account != null
                && transaction.Destinations.All(destination => destination.BuiltInParty == null))
            .SelectMany(transaction => transaction.Destinations, (transaction, destination) => new { transaction, destination })
            .SelectMany(item => item.destination.FundAssignments, (item, assignment) => new
            {
                item.transaction.Id,
                item.transaction.Date,
                SourceId = item.transaction.Source.Account!.Id,
                SourceName = item.transaction.Source.Account.Name,
                DestinationId = EF.Property<int>(item.destination, "Id"),
                AccountId = (Guid?)item.destination.Account!.Id,
                AccountName = item.destination.Account.Name,
                IsAccountIgnored = (bool?)item.destination.Account.IgnoresRecurringChargeSuggestions,
                LocationId = (Guid?)item.destination.Location!.Id,
                LocationName = item.destination.Location.Name,
                IsLocationIgnored = (bool?)item.destination.Location.IgnoresRecurringChargeSuggestions,
                item.destination.Amount,
                assignment.FundId,
                AssignedAmount = assignment.Amount,
            })
            .ToListAsync(cancellationToken);
        Dictionary<Guid, string> fundNames = await databaseContext.Funds
            .AsNoTracking()
            .ToDictionaryAsync(fund => fund.Id, fund => fund.Name, cancellationToken);
        return rows.GroupBy(row => row.Id)
            .Where(transaction => transaction.All(row => row.IsAccountIgnored != true && row.IsLocationIgnored != true))
            .Select(transaction => new UnlinkedPayment(
                transaction.First().SourceId,
                transaction.First().SourceName,
                transaction.Key,
                transaction.First().Date,
                transaction.GroupBy(row => row.DestinationId)
                    .OrderBy(destination => destination.Key)
                    .Select(destination => destination.MaxBy(row => row.AssignedAmount)!)
                    .Select(row => new UnlinkedPaymentDestination(
                        row.AccountId,
                        row.LocationId,
                        row.LocationName ?? row.AccountName,
                        row.FundId,
                        fundNames[row.FundId],
                        row.Amount))
                    .ToList()))
            .ToList();
    }
}
