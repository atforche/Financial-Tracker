namespace Domain.Locations.Queries;

/// <summary>
/// The Funds that paid for one Transaction's spending at a Location.
/// </summary>
public sealed record LocationSpending(
    Guid LocationId,
    Guid TransactionId,
    DateOnly Date,
    int Sequence,
    IReadOnlyCollection<Guid> FundIds);

/// <summary>
/// The Fund that the next spending at a Location most likely uses, if there is a clear one, and the Funds recently used
/// there, latest first. The suggested Fund can't be used before its start date, if it has one.
/// </summary>
public sealed record LocationFundSuggestion(
    Guid LocationId,
    Guid? SuggestedFundId,
    DateOnly? SuggestedFundStartDate,
    IReadOnlyCollection<Guid> RecentFundIds)
{
    /// <summary>
    /// Number of latest Transactions at a Location that are considered
    /// </summary>
    private const int RecentCount = 5;

    /// <summary>
    /// Number of those Transactions that must have used only the suggested Fund. With fewer Transactions, all must have.
    /// </summary>
    private const int RequiredCount = 4;

    /// <summary>
    /// Builds the suggestion for a Location from all of the spending there.
    /// </summary>
    internal static LocationFundSuggestion Create(
        Guid locationId,
        IEnumerable<LocationSpending> spending,
        IReadOnlyDictionary<Guid, DateOnly> fundStartDates)
    {
        var recent = spending
            .OrderByDescending(item => item.Date)
            .ThenByDescending(item => item.Sequence)
            .Take(RecentCount)
            .ToList();
        Guid? suggestedFundId = recent
            .Where(item => item.FundIds.Count == 1)
            .GroupBy(item => item.FundIds.Single())
            .Where(group => group.Count() >= Math.Min(RequiredCount, recent.Count))
            .Select(group => (Guid?)group.Key)
            .SingleOrDefault();
        return new LocationFundSuggestion(
            locationId,
            suggestedFundId,
            suggestedFundId != null && fundStartDates.TryGetValue(suggestedFundId.Value, out DateOnly startDate) ? startDate : null,
            recent.SelectMany(item => item.FundIds).Distinct().ToList());
    }
}
