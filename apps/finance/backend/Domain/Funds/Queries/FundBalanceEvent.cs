using Domain.AccountingPeriods;
using Domain.BalanceEvents;
using Domain.Transactions;

namespace Domain.Funds.Queries;

/// <summary>
/// Represents an interpreted Fund balance event.
/// The previous and new balances are null until the event posts.
/// </summary>
public sealed record FundBalanceEvent(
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
    FundBalanceEventParty Source,
    IReadOnlyList<FundBalanceEventParty> Destinations,
    FundBalance? PreviousBalance,
    FundBalance? NewBalance)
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
