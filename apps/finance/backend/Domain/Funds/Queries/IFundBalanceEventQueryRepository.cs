namespace Domain.Funds.Queries;

/// <summary>
/// Defines persisted facts needed for Fund balance-event queries.
/// </summary>
public interface IFundBalanceEventQueryRepository
{
    /// <summary>
    /// Retrieves Funds with the provided IDs.
    /// </summary>
    Task<IReadOnlyCollection<Fund>> GetFundsAsync(
        IReadOnlyCollection<Guid> ids,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves ordered Fund balance histories for the provided Funds.
    /// </summary>
    Task<IReadOnlyCollection<FundBalanceHistory>> GetFundHistoriesAsync(
        IReadOnlyCollection<Guid> ids,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves all posted period-scoped balance checkpoints.
    /// </summary>
    Task<IReadOnlyCollection<FundBalanceHistory>> GetPeriodHistoriesAsync(
        Guid fundId,
        Guid accountingPeriodId,
        CancellationToken cancellationToken = default);
}
