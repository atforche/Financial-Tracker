using Domain.AccountingPeriods;
using Domain.BalanceEvents;
using Domain.Transactions;

namespace Domain.Accounts.Queries;

/// <summary>
/// Represents an interpreted Account balance event.
/// The previous and new balances are null until the event posts.
/// </summary>
public sealed record AccountBalanceEvent(
    AccountingPeriod AccountingPeriod,
    TransactionId TransactionId,
    string? Note,
    DateOnly TransactionDate,
    int TransactionSequence,
    DateOnly? EventDate,
    int? EventDateSequence,
    BalanceEventType Type,
    decimal Amount,
    Account Account,
    AccountBalanceEventParty Source,
    IReadOnlyList<AccountBalanceEventParty> Destinations,
    AccountBalance? PreviousBalance,
    AccountBalance? NewBalance)
{
    /// <summary>
    /// Names of the Funds a Spending or Refund Transaction is assigned to, empty for other Transactions.
    /// </summary>
    public IReadOnlyCollection<string> FundNames { get; init; } = [];

    /// <summary>
    /// Gets whether the event has posted.
    /// </summary>
    public bool IsPosted => EventDate.HasValue;
}
