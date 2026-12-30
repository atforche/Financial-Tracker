namespace Models.Transactions.Types;

/// <summary>
/// Model representing money moving from one account or location to others
/// </summary>
public sealed class AccountTransactionModel : TransactionModel
{
    /// <summary>
    /// Where the money comes from
    /// </summary>
    public required AccountTransactionSourceModel Source { get; init; }

    /// <summary>
    /// Where the money goes
    /// </summary>
    public required IReadOnlyCollection<AccountTransactionDestinationModel> Destinations { get; init; }

    /// <summary>
    /// Breakdown of income before deductions, or empty when there is none
    /// </summary>
    public required IReadOnlyCollection<IncomeLineModel> IncomeLines { get; init; }

    /// <summary>
    /// Amounts taken out of the income lines
    /// </summary>
    public required IReadOnlyCollection<IncomeDeductionModel> IncomeDeductions { get; init; }

    /// <summary>
    /// ID of the Expected Income Source this income was planned as, or null when it is unplanned or not income
    /// </summary>
    public required Guid? ExpectedIncomeSourceId { get; init; }

    /// <summary>
    /// The recurring charge that this spending pays, or null when it doesn't pay any
    /// </summary>
    public required RecurringChargeLinkModel? RecurringCharge { get; init; }
}
