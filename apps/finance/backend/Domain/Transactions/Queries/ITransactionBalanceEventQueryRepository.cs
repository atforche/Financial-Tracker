namespace Domain.Transactions.Queries;

/// <summary>
/// Defines Transaction fact retrieval shared by balance-event queries.
/// </summary>
public interface ITransactionBalanceEventQueryRepository
{
    /// <summary>
    /// Retrieves Transactions affecting the provided Account in the supplied date range.
    /// </summary>
    Task<IReadOnlyCollection<Transaction>> GetForAccountAsync(
        Guid accountId,
        DateOnly? startDate,
        DateOnly? endDate,
        IReadOnlyCollection<Guid>? accountingPeriodIds,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves Transactions with Account postings in the supplied posting-date range.
    /// </summary>
    Task<IReadOnlyCollection<Transaction>> GetForAccountPostingsAsync(
        Guid accountId, DateOnly? startDate, DateOnly? endDate,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves Transactions with Fund postings in the supplied posting-date range.
    /// </summary>
    Task<IReadOnlyCollection<Transaction>> GetForFundPostingsAsync(
        DateOnly? startDate, DateOnly? endDate,
        IReadOnlyCollection<Guid>? fundIds,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves Transactions in the provided Accounting Periods that affect any of the provided Funds.
    /// </summary>
    Task<IReadOnlyCollection<Transaction>> GetForFundsAsync(
        IReadOnlyCollection<Guid> accountingPeriodIds,
        IReadOnlyCollection<Guid> fundIds,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves Transactions in the provided Accounting Periods.
    /// </summary>
    Task<IReadOnlyCollection<Transaction>> GetAsync(
        IReadOnlyCollection<Guid> accountingPeriodIds,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves Transactions with unposted portions affecting any of the provided Accounts.
    /// </summary>
    Task<IReadOnlyCollection<Transaction>> GetPendingForAccountsAsync(
        IReadOnlyCollection<Guid> accountIds,
        IReadOnlyCollection<Guid>? accountingPeriodIds = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves Transactions with unposted Fund assignments affecting any of the provided Funds.
    /// </summary>
    Task<IReadOnlyCollection<Transaction>> GetPendingForFundsAsync(
        IReadOnlyCollection<Guid>? fundIds,
        CancellationToken cancellationToken = default);
}
