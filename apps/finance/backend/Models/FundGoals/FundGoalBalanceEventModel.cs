using Models.BalanceEvents;
using Models.Funds;

namespace Models.FundGoals;

/// <summary>
/// Balance event showing a Transaction's effect on Fund Goal totals.
/// </summary>
public sealed class FundGoalBalanceEventModel : BalanceEventModel
{
    /// <summary>
    /// Fund whose Fund Goal totals were affected.
    /// </summary>
    public required FundModel Fund { get; init; }

    /// <summary>
    /// Source associated with the balance event's Transaction.
    /// </summary>
    public required FundGoalBalanceEventPartyModel Source { get; init; }

    /// <summary>
    /// Destinations associated with the balance event's Transaction.
    /// </summary>
    public required IReadOnlyList<FundGoalBalanceEventPartyModel> Destinations { get; init; }

    /// <summary>
    /// Names of the accounts the money was spent from or received into, empty for fund transactions.
    /// </summary>
    public required IReadOnlyCollection<string> AccountNames { get; init; }

    /// <summary>
    /// Totals immediately before the Transaction.
    /// Null until the event posts.
    /// </summary>
    public required FundGoalTotalsModel? PreviousTotals { get; init; }

    /// <summary>
    /// Totals immediately after the Transaction.
    /// Null until the event posts.
    /// </summary>
    public required FundGoalTotalsModel? NewTotals { get; init; }
}
