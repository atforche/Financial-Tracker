using Domain.AccountingPeriods;
using Domain.BalanceEvents;
using Domain.Funds;
using Domain.Transactions;

namespace Domain.FundGoals.Queries;

/// <summary>
/// Represents an interpreted Fund Goal balance event.
/// The previous and new totals are null until the event posts.
/// </summary>
public sealed record FundGoalBalanceEvent(
    AccountingPeriod AccountingPeriod,
    TransactionId TransactionId,
    string? Note,
    DateOnly TransactionDate,
    int TransactionSequence,
    DateOnly? EventDate,
    int? EventDateSequence,
    BalanceEventType Type,
    decimal Amount,
    Fund Fund,
    FundGoalBalanceEventParty Source,
    IReadOnlyList<FundGoalBalanceEventParty> Destinations,
    FundGoalTotals? PreviousTotals,
    FundGoalTotals? NewTotals)
{
    /// <summary>
    /// Names of the Accounts the money was spent from or received into, empty for Fund Transactions.
    /// </summary>
    public IReadOnlyCollection<string> AccountNames { get; init; } = [];

    /// <summary>
    /// Gets whether the event has posted.
    /// </summary>
    public bool IsPosted => EventDate.HasValue;
}
