namespace Domain.Accounts.Queries;

/// <summary>
/// Persisted Account balance history facts.
/// </summary>
public sealed record AccountDateBalanceFact(Guid AccountId, DateOnly Date, int Sequence, decimal PostedBalance);
