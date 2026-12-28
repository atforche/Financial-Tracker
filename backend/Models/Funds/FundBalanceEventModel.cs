using Models.BalanceEvents;

namespace Models.Funds;

/// <summary>
/// Model representing a balance event for a fund.
/// </summary>
public class FundBalanceEventModel : BalanceEventModel
{
    /// <summary>
    /// Fund affected by the balance event.
    /// </summary>
    public required FundModel Fund { get; init; }

    /// <summary>
    /// Source associated with the balance event's Transaction.
    /// </summary>
    public required FundBalanceEventPartyModel Source { get; init; }

    /// <summary>
    /// Destinations associated with the balance event's Transaction.
    /// </summary>
    public required IReadOnlyList<FundBalanceEventPartyModel> Destinations { get; init; }

    /// <summary>
    /// Names of the accounts the money was spent from or received into, empty for fund transactions.
    /// </summary>
    public required IReadOnlyCollection<string> AccountNames { get; init; }

    /// <summary>
    /// Fund balance prior to the balance event.
    /// Null until the event posts.
    /// </summary>
    public required FundBalanceModel? PreviousBalance { get; init; }

    /// <summary>
    /// Fund balance after the balance event.
    /// Null until the event posts.
    /// </summary>
    public required FundBalanceModel? NewBalance { get; init; }
}
