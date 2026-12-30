using Domain.Accounts;
using Domain.Funds;
using Domain.Locations;

namespace Domain.RecurringCharges;

/// <summary>
/// One of the accounts or locations that a <see cref="RecurringCharge"/> sends money to
/// </summary>
public sealed class RecurringChargeDestination
{
    /// <summary>
    /// Account for this destination, or null when the money goes to a location
    /// </summary>
    public Account? Account { get; private set; }

    /// <summary>
    /// Location for this destination, or null when the money goes to an account
    /// </summary>
    public Location? Location { get; private set; }

    /// <summary>
    /// Fund that usually pays for this destination
    /// </summary>
    public Fund Fund { get; private set; }

    /// <summary>
    /// Amount to expect, which follows the latest payment, or null when the amount is different every time
    /// </summary>
    public decimal? Amount { get; internal set; }

    /// <summary>
    /// ID of the account or location
    /// </summary>
    public Guid PartyId => Account?.Id.Value ?? Location!.Id.Value;

    /// <summary>
    /// Name of the account or location
    /// </summary>
    public string Name => Account?.Name ?? Location!.Name;

    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    public RecurringChargeDestination(Account? account, Location? location, Fund fund, decimal? amount)
    {
        Account = account;
        Location = location;
        Fund = fund;
        Amount = amount;
    }

    /// <summary>
    /// Constructs a default instance of this class
    /// </summary>
    private RecurringChargeDestination()
    {
        Fund = null!;
    }
}
