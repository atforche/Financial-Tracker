namespace Models.Transactions.Create;

/// <summary>
/// Model representing everything about an account transaction that is entered the same way when creating and updating it
/// </summary>
public sealed class CreateAccountTransactionDetailsModel
{
    /// <summary>
    /// Where the money comes from
    /// </summary>
    public required CreateAccountTransactionSourceModel Source { get; init; }

    /// <summary>
    /// Where the money goes
    /// </summary>
    public required IReadOnlyCollection<CreateAccountTransactionDestinationModel> Destinations { get; init; }

    /// <summary>
    /// What the money is. Required when it comes into a tracked account from anywhere other than a tracked account, and
    /// not allowed otherwise.
    /// </summary>
    public IncomingMoneyModel? IncomingMoney { get; init; }

    /// <summary>
    /// Optional breakdown of income before deductions
    /// </summary>
    public required IReadOnlyCollection<CreateIncomeLineModel> IncomeLines { get; init; }

    /// <summary>
    /// Amounts taken out of the income lines
    /// </summary>
    public required IReadOnlyCollection<CreateIncomeDeductionModel> IncomeDeductions { get; init; }

    /// <summary>
    /// ID of the Expected Income Source this income was planned as, or null when it is unplanned or not income
    /// </summary>
    public Guid? ExpectedIncomeSourceId { get; init; }

    /// <summary>
    /// The recurring charge that this spending pays, or null when it doesn't pay any
    /// </summary>
    public RecurringChargeLinkModel? RecurringCharge { get; init; }
}
