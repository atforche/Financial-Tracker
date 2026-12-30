namespace Models.Locations;

/// <summary>
/// API model for the Funds that spending at a Location usually uses.
/// </summary>
public class LocationFundSuggestionModel
{
    /// <summary>
    /// Location ID.
    /// </summary>
    public required Guid LocationId { get; init; }

    /// <summary>
    /// Fund that the next spending most likely uses, or null when recent spending doesn't agree on one.
    /// </summary>
    public required Guid? SuggestedFundId { get; init; }

    /// <summary>
    /// First date that the suggested Fund can be used, or null when there is no limit.
    /// </summary>
    public required DateOnly? SuggestedFundStartDate { get; init; }

    /// <summary>
    /// Funds used by recent spending, latest first.
    /// </summary>
    public required IReadOnlyCollection<Guid> RecentFundIds { get; init; }
}
