using Models.Locations;

namespace Models.RecurringCharges;

/// <summary>
/// Model representing a request to update a recurring charge
/// </summary>
public class UpdateRecurringChargeModel
{
    /// <summary>
    /// ID of the account that usually pays the charge
    /// </summary>
    public required Guid AccountId { get; init; }

    /// <summary>
    /// Accounts and locations that the charge sends money to
    /// </summary>
    public required IReadOnlyList<RecurringChargeDestinationInputModel> Destinations { get; init; }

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
}

/// <summary>
/// Model representing an account or location that a recurring charge should send money to
/// </summary>
public sealed class RecurringChargeDestinationInputModel
{
    /// <summary>
    /// ID of the account, when the money goes to an account
    /// </summary>
    public Guid? AccountId { get; init; }

    /// <summary>
    /// Location, when the money goes to a location
    /// </summary>
    public LocationInputModel? Location { get; init; }

    /// <summary>
    /// ID of the fund that usually pays for this destination
    /// </summary>
    public required Guid FundId { get; init; }

    /// <summary>
    /// Amount to expect, or null when it is different every time
    /// </summary>
    public required decimal? Amount { get; init; }
}

/// <summary>
/// Model representing a request to create a recurring charge
/// </summary>
public sealed class CreateRecurringChargeModel : UpdateRecurringChargeModel
{
    /// <summary>
    /// IDs of the transactions that already paid the charge
    /// </summary>
    public IReadOnlyCollection<Guid> TransactionIds { get; init; } = [];
}

/// <summary>
/// Model representing a request about one date of a recurring charge
/// </summary>
public sealed class RecurringChargeDateModel
{
    /// <summary>
    /// The date
    /// </summary>
    public required DateOnly Date { get; init; }
}

/// <summary>
/// Model representing a request to stop suggesting that money goes to accounts or locations regularly
/// </summary>
public sealed class DismissRecurringChargeSuggestionModel
{
    /// <summary>
    /// IDs of the accounts
    /// </summary>
    public IReadOnlyCollection<Guid> AccountIds { get; init; } = [];

    /// <summary>
    /// IDs of the locations
    /// </summary>
    public IReadOnlyCollection<Guid> LocationIds { get; init; } = [];
}
