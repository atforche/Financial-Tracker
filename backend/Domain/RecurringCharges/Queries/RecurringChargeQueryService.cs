
namespace Domain.RecurringCharges.Queries;

/// <summary>
/// Service for querying Recurring Charges
/// </summary>
public sealed class RecurringChargeQueryService(IRecurringChargeQueryRepository recurringChargeQueryRepository)
{
    /// <summary>
    /// Gets every Recurring Charge, by when it is expected next, with those that ended last
    /// </summary>
    public async Task<IReadOnlyCollection<RecurringChargeDetails>> GetAllAsync(CancellationToken cancellationToken)
    {
        ILookup<RecurringChargeId, RecurringChargePayment> payments = (await recurringChargeQueryRepository.GetPaymentsAsync(cancellationToken))
            .ToLookup(payment => payment.RecurringChargeId);
        return (await recurringChargeQueryRepository.GetAllAsync(cancellationToken))
            .Select(charge => new RecurringChargeDetails(charge, payments[charge.Id]))
            .OrderBy(details => details.Schedule.NextDate ?? DateOnly.MaxValue)
            .ThenBy(details => details.RecurringCharge.Destinations[0].Name, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    /// <summary>
    /// Gets the dates that Recurring Charges are still expected on up to the provided one, earliest first
    /// </summary>
    public async Task<IReadOnlyCollection<RecurringChargeOccurrence>> GetOutstandingAsync(
        DateOnly through,
        CancellationToken cancellationToken) => (await GetAllAsync(cancellationToken))
            .SelectMany(details => details.Schedule.GetOutstandingDates(through).Select(date => new RecurringChargeOccurrence(details, date)))
            .OrderBy(occurrence => occurrence.Date)
            .ToList();

    /// <summary>
    /// Gets the charges that recent spending looks like, by Location name
    /// </summary>
    public async Task<IReadOnlyCollection<RecurringChargeSuggestion>> GetSuggestionsAsync(
        DateOnly today,
        CancellationToken cancellationToken)
    {
        ILookup<string, RecurringCharge> charges = (await recurringChargeQueryRepository.GetAllAsync(cancellationToken))
            .ToLookup(charge => GetKey(charge.Destinations.Select(destination => destination.PartyId)));
        DateOnly since = today.AddMonths(-RecurringChargeSuggestion.HistoryMonthCount);
        return (await recurringChargeQueryRepository.GetUnlinkedPaymentsAsync(since, cancellationToken))
            .GroupBy(payment => GetKey(payment.Destinations.Select(destination => destination.PartyId)))
            .SelectMany(payments => RecurringChargeSuggestion.Find(payments, charges[payments.Key].ToList(), today))
            .OrderBy(suggestion => suggestion.LastPayment.Destinations[0].Name, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    /// <summary>
    /// Identifies everywhere that a payment or charge sends money, whatever the order
    /// </summary>
    private static string GetKey(IEnumerable<Guid> partyIds) => string.Join(',', partyIds.Order());
}
