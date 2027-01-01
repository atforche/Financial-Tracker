using Domain.Accounts;
using Domain.Funds;
using Domain.Locations;

namespace Domain.Transactions.Accounts;

/// <summary>
/// One of the accounts or locations that a <see cref="AccountTransaction"/> sends money to
/// </summary>
public class AccountTransactionDestination
{
    private readonly List<FundAmount> _fundAssignments = [];

    /// <summary>
    /// Account for this destination, or null when the money goes elsewhere
    /// </summary>
    public Account? Account { get; private set; }

    /// <summary>
    /// Posted date for this destination
    /// </summary>
    public DateOnly? PostedDate { get; internal set; }

    /// <summary>
    /// Location for this destination, or null when the money goes elsewhere
    /// </summary>
    public Location? Location { get; private set; }

    /// <summary>
    /// Built-in party for this destination, or null when the money goes to an account or a location
    /// </summary>
    public BuiltInParty? BuiltInParty { get; private set; }

    /// <summary>
    /// Name of whichever the money goes to
    /// </summary>
    public string Name => Account?.Name ?? Location?.Name ?? BuiltInParty!.Value.GetName();

    /// <summary>
    /// ID of the account or location, or null when the money goes to neither
    /// </summary>
    internal Guid? PartyId => Account?.Id ?? Location?.Id;

    /// <summary>
    /// Amount for this destination
    /// </summary>
    public decimal Amount { get; private set; }

    /// <summary>
    /// Funds that this destination's money is spent from, returned to, or added to
    /// </summary>
    public IReadOnlyList<FundAmount> FundAssignments => _fundAssignments;

    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    public AccountTransactionDestination(
        Account? account,
        Location? location,
        BuiltInParty? builtInParty,
        decimal amount,
        IEnumerable<FundAmount> fundAssignments)
        : this(account, null, location, amount, fundAssignments)
    {
        BuiltInParty = builtInParty;
    }

    /// <summary>
    /// Constructs a new instance of this class with a posted date
    /// </summary>
    internal AccountTransactionDestination(
        Account? account,
        DateOnly? postedDate,
        Location? location,
        decimal amount,
        IEnumerable<FundAmount> fundAssignments)
    {
        Account = account;
        PostedDate = postedDate;
        Location = location;
        Amount = amount;
        _fundAssignments.AddRange(fundAssignments);
    }

    /// <summary>
    /// Constructs a new default instance of this class
    /// </summary>
    private AccountTransactionDestination()
    {
    }

    /// <summary>
    /// Assigns whatever the fund assignments leave over to the unassigned fund
    /// </summary>
    internal void AssignRemainder()
    {
        decimal remainder = Amount - _fundAssignments.Sum(assignment => assignment.Amount);
        if (remainder == 0)
        {
            return;
        }
        decimal unassigned = _fundAssignments.Where(assignment => assignment.FundId == Fund.UnassignedFundId).Sum(assignment => assignment.Amount);
        _ = _fundAssignments.RemoveAll(assignment => assignment.FundId == Fund.UnassignedFundId);
        _fundAssignments.Add(new FundAmount { FundId = Fund.UnassignedFundId, Amount = unassigned + remainder });
    }
}
