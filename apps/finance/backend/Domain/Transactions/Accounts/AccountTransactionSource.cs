using Domain.Accounts;
using Domain.Locations;

namespace Domain.Transactions.Accounts;

/// <summary>
/// The account or location that a <see cref="AccountTransaction"/> takes money from
/// </summary>
public class AccountTransactionSource
{
    /// <summary>
    /// Account for this source, or null when the money comes from elsewhere
    /// </summary>
    public Account? Account { get; private set; }

    /// <summary>
    /// Posted date for this source
    /// </summary>
    public DateOnly? PostedDate { get; internal set; }

    /// <summary>
    /// Location for this source, or null when the money comes from elsewhere
    /// </summary>
    public Location? Location { get; private set; }

    /// <summary>
    /// Built-in party for this source, or null when the money comes from an account or a location
    /// </summary>
    public BuiltInParty? BuiltInParty { get; private set; }

    /// <summary>
    /// Name of whichever the money comes from
    /// </summary>
    public string Name => Account?.Name ?? Location?.Name ?? BuiltInParty!.Value.GetName();

    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    public AccountTransactionSource(Account? account, Location? location, BuiltInParty? builtInParty)
        : this(account, null, location)
    {
        BuiltInParty = builtInParty;
    }

    /// <summary>
    /// Constructs a new instance of this class with a posted date
    /// </summary>
    internal AccountTransactionSource(Account? account, DateOnly? postedDate, Location? location)
    {
        Account = account;
        PostedDate = postedDate;
        Location = location;
    }

    /// <summary>
    /// Constructs a new default instance of this class
    /// </summary>
    private AccountTransactionSource()
    {
    }
}
