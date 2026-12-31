namespace Domain.Accounts;

/// <summary>
/// Interface representing methods to interact with a collection of <see cref="AccountBalanceHistory"/>
/// </summary>
public interface IAccountBalanceHistoryRepository
{
    /// <summary>
    /// Gets the previous posted history in the same Accounting Period.
    /// </summary>
    AccountBalanceHistory? GetLatestPeriodHistoryEarlierThan(
        Guid accountId,
        Guid accountingPeriodId,
        DateOnly historyDate,
        int sequence);

    /// <summary>
    /// Gets the latest Account Balance History entry for the specified Account ID
    /// </summary>
    AccountBalanceHistory? GetLatestForAccount(Guid accountId);

    /// <summary>
    /// Gets all Account Balance History entries for the specified Transaction ID
    /// </summary>
    IReadOnlyCollection<AccountBalanceHistory> GetAllByTransactionId(Guid transactionId);

    /// <summary>
    /// Gets all Account Balance History entries for the specified Transaction ID and Account ID
    /// </summary>
    IReadOnlyCollection<AccountBalanceHistory> GetAllByTransactionIdAndAccountId(Guid transactionId, Guid accountId);

    /// <summary>
    /// Gets the latest Account Balance History entry earlier than the specified date and sequence number
    /// </summary>
    AccountBalanceHistory? GetLatestHistoryEarlierThan(Guid accountId, DateOnly historyDate, int sequenceNumber);

    /// <summary>
    /// Gets all Account Balance History entries later than the specified date and sequence number
    /// </summary>
    IReadOnlyCollection<AccountBalanceHistory> GetAllHistoriesLaterThan(Guid accountId, DateOnly historyDate, int sequence);

    /// <summary>
    /// Adds the provided Account Balance History to the repository
    /// </summary>
    void Add(AccountBalanceHistory accountBalanceHistory);

    /// <summary>
    /// Deletes the provided Account Balance History from the repository
    /// </summary>
    void Delete(AccountBalanceHistory accountBalanceHistory);
}
