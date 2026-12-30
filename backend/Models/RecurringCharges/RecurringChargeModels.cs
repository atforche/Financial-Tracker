namespace Models.RecurringCharges;

/// <summary>
/// Model representing spending that happens on a regular schedule
/// </summary>
public class RecurringChargeModel
{
    /// <summary>
    /// ID of the recurring charge
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Accounts and locations that the charge sends money to
    /// </summary>
    public required IReadOnlyList<RecurringChargeDestinationModel> Destinations { get; init; }

    /// <summary>
    /// ID of the account that usually pays the charge
    /// </summary>
    public required Guid AccountId { get; init; }

    /// <summary>
    /// Name of the account that usually pays the charge
    /// </summary>
    public required string AccountName { get; init; }

    /// <summary>
    /// Amount to expect altogether, or null when it is different every time
    /// </summary>
    public required decimal? Amount { get; init; }

    /// <summary>
    /// What the charge comes to per month on average, or null while its amount isn't known
    /// </summary>
    public required decimal? AverageMonthlyAmount { get; init; }

    /// <summary>
    /// What the charge takes from each of the funds that pay for it
    /// </summary>
    public required IReadOnlyList<RecurringChargeFundModel> Funds { get; init; }

    /// <summary>
    /// Number of weeks or months between charges
    /// </summary>
    public required int IntervalCount { get; init; }

    /// <summary>
    /// Whether the interval is in weeks or months
    /// </summary>
    public required RecurringChargeIntervalUnitModel IntervalUnit { get; init; }

    /// <summary>
    /// Earliest date that was neither paid nor skipped, which can be in the past, or null when the charge has ended
    /// </summary>
    public required DateOnly? NextDate { get; init; }

    /// <summary>
    /// The latest payment, or null when there isn't one yet
    /// </summary>
    public required RecurringChargePaymentModel? LastPayment { get; init; }
}

/// <summary>
/// Model representing what a recurring charge takes from one of the funds that pay for it
/// </summary>
public sealed class RecurringChargeFundModel
{
    /// <summary>
    /// ID of the fund
    /// </summary>
    public required Guid FundId { get; init; }

    /// <summary>
    /// Amount to expect each time, averaged when it varies, or null while it isn't known
    /// </summary>
    public required decimal? ExpectedAmount { get; init; }

    /// <summary>
    /// What the charge takes from the fund per month on average, or null while its amount isn't known
    /// </summary>
    public required decimal? MonthlyAmount { get; init; }
}

/// <summary>
/// Model representing one of the accounts or locations that a recurring charge sends money to
/// </summary>
public sealed class RecurringChargeDestinationModel
{
    /// <summary>
    /// ID of the account, or null when the money goes to a location
    /// </summary>
    public required Guid? AccountId { get; init; }

    /// <summary>
    /// ID of the location, or null when the money goes to an account
    /// </summary>
    public required Guid? LocationId { get; init; }

    /// <summary>
    /// Name of the account or location
    /// </summary>
    public required string Name { get; init; }

    /// <summary>
    /// ID of the fund that usually pays for this destination
    /// </summary>
    public required Guid FundId { get; init; }

    /// <summary>
    /// Name of the fund that usually pays for this destination
    /// </summary>
    public required string FundName { get; init; }

    /// <summary>
    /// Amount to expect, which follows the latest payment, or null when it is different every time
    /// </summary>
    public required decimal? Amount { get; init; }
}

/// <summary>
/// Model representing a recurring charge with its history
/// </summary>
public sealed class RecurringChargeDetailModel : RecurringChargeModel
{
    /// <summary>
    /// Transactions that paid the charge, latest first
    /// </summary>
    public required IReadOnlyCollection<RecurringChargePaymentModel> Payments { get; init; }

    /// <summary>
    /// Dates of the current schedule that were skipped, latest first
    /// </summary>
    public required IReadOnlyCollection<DateOnly> SkippedDates { get; init; }

    /// <summary>
    /// Dates up to the requested one that were neither paid nor skipped, earliest first
    /// </summary>
    public required IReadOnlyCollection<DateOnly> OutstandingDates { get; init; }
}

/// <summary>
/// Model representing a transaction that paid a recurring charge
/// </summary>
public sealed class RecurringChargePaymentModel
{
    /// <summary>
    /// ID of the transaction
    /// </summary>
    public required Guid TransactionId { get; init; }

    /// <summary>
    /// Date that the charge was due
    /// </summary>
    public required DateOnly DueDate { get; init; }

    /// <summary>
    /// Date of the transaction
    /// </summary>
    public required DateOnly Date { get; init; }

    /// <summary>
    /// Amount paid
    /// </summary>
    public required decimal Amount { get; init; }
}

/// <summary>
/// Model representing one date that a recurring charge is still expected on
/// </summary>
public sealed class RecurringChargeOccurrenceModel
{
    /// <summary>
    /// The recurring charge
    /// </summary>
    public required RecurringChargeModel RecurringCharge { get; init; }

    /// <summary>
    /// Date that the charge is due
    /// </summary>
    public required DateOnly Date { get; init; }
}

/// <summary>
/// Model representing payments that look like a recurring charge which isn't set up yet
/// </summary>
public sealed class RecurringChargeSuggestionModel
{
    /// <summary>
    /// Accounts and locations that the charge sends money to
    /// </summary>
    public required IReadOnlyList<RecurringChargeDestinationModel> Destinations { get; init; }

    /// <summary>
    /// ID of the account that the latest payment came from
    /// </summary>
    public required Guid AccountId { get; init; }

    /// <summary>
    /// Name of the account that the latest payment came from
    /// </summary>
    public required string AccountName { get; init; }

    /// <summary>
    /// Amount to expect altogether, or null when it seems to be different every time
    /// </summary>
    public required decimal? Amount { get; init; }

    /// <summary>
    /// Amount of the latest payment
    /// </summary>
    public required decimal LastAmount { get; init; }

    /// <summary>
    /// Date of the latest payment
    /// </summary>
    public required DateOnly LastDate { get; init; }

    /// <summary>
    /// Number of weeks or months between charges
    /// </summary>
    public required int IntervalCount { get; init; }

    /// <summary>
    /// Whether the interval is in weeks or months
    /// </summary>
    public required RecurringChargeIntervalUnitModel IntervalUnit { get; init; }

    /// <summary>
    /// Next date to expect the charge
    /// </summary>
    public required DateOnly NextDate { get; init; }

    /// <summary>
    /// IDs of the transactions that look like the charge, earliest first
    /// </summary>
    public required IReadOnlyCollection<Guid> TransactionIds { get; init; }
}

/// <summary>
/// Units that the time between charges is counted in
/// </summary>
public enum RecurringChargeIntervalUnitModel
{
    /// <summary>
    /// Weeks
    /// </summary>
    Week,

    /// <summary>
    /// Months
    /// </summary>
    Month,
}
