using Models.Accounts;
using Models.FundGoals;
using Models.Funds;
using Models.Locations;

namespace Models.Transactions.Types;

/// <summary>
/// Model representing one of the accounts or locations that an account transaction sends money to
/// </summary>
public sealed class AccountTransactionDestinationModel
{
    /// <summary>
    /// Account for this destination, or null when the money goes elsewhere
    /// </summary>
    public AccountBalanceEventModel? Account { get; init; }

    /// <summary>
    /// Location for this destination, or null when the money goes elsewhere
    /// </summary>
    public LocationWithAmountModel? Location { get; init; }

    /// <summary>
    /// Built-in party, or null when the money goes to an account or a location
    /// </summary>
    public BuiltInPartyModel? BuiltInParty { get; init; }

    /// <summary>
    /// Amount for this destination
    /// </summary>
    public required decimal Amount { get; init; }

    /// <summary>
    /// Date the transaction was posted to this destination's account
    /// </summary>
    public required DateOnly? PostedDate { get; init; }

    /// <summary>
    /// Funds that this destination's money is spent from, returned to, or added to
    /// </summary>
    public required IReadOnlyCollection<FundBalanceEventModel> FundAssignments { get; init; }

    /// <summary>
    /// Fund goal changes for this destination's fund assignments
    /// </summary>
    public required IReadOnlyCollection<FundGoalBalanceEventModel> FundGoals { get; init; }
}
