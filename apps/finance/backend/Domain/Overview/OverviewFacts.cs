namespace Domain.Overview;

/// <summary>
/// Persisted effect of a Transaction that has not yet posted to one of its Accounts.
/// </summary>
public sealed record OverviewUnpostedEffect(
    Guid AccountId,
    string AccountName,
    Guid TransactionId,
    DateOnly Date,
    decimal PendingDebitAmount,
    decimal PendingCreditAmount);
