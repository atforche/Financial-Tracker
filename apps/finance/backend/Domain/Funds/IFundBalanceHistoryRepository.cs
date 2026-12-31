namespace Domain.Funds;

/// <summary>
/// Interface representing methods to interact with a collection of <see cref="FundBalanceHistory"/>
/// </summary>
public interface IFundBalanceHistoryRepository
{
    /// <summary>
    /// Gets the previous posted history in the same Accounting Period.
    /// </summary>
    FundBalanceHistory? GetLatestPeriodHistoryEarlierThan(Guid fundId, Guid accountingPeriodId, DateOnly historyDate, int sequence);

    /// <summary>
    /// Gets the latest Fund Balance History entry for the specified Fund ID
    /// </summary>
    FundBalanceHistory? GetLatestForFund(Guid fundId);

    /// <summary>
    /// Gets all Fund Balance History entries for the specified Transaction ID
    /// </summary>
    IReadOnlyCollection<FundBalanceHistory> GetAllByTransactionId(Guid transactionId);

    /// <summary>
    /// Gets the latest Fund Balance History entry earlier than the specified date and sequence number
    /// </summary>
    FundBalanceHistory? GetLatestHistoryEarlierThan(Guid fundId, DateOnly historyDate, int sequenceNumber);

    /// <summary>
    /// Gets all Fund Balance History entries later than the specified date and sequence number
    /// </summary>
    IReadOnlyCollection<FundBalanceHistory> GetAllHistoriesLaterThan(Guid fundId, DateOnly historyDate, int sequence);

    /// <summary>
    /// Adds the provided Fund Balance History to the repository
    /// </summary>
    void Add(FundBalanceHistory fundBalanceHistory);

    /// <summary>
    /// Deletes the provided Fund Balance History from the repository
    /// </summary>
    void Delete(FundBalanceHistory fundBalanceHistory);
}
