using Models.Funds;
using Models.Locations;

namespace Models.Transactions.Create;

/// <summary>
/// Model representing a request for one of the accounts or locations that an account transaction sends money to
/// </summary>
public sealed class CreateAccountTransactionDestinationModel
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
    /// Built-in party, when the money goes to neither an account nor a location
    /// </summary>
    public BuiltInPartyModel? BuiltInParty { get; init; }

    /// <summary>
    /// Amount for this destination
    /// </summary>
    public required decimal Amount { get; init; }

    /// <summary>
    /// Funds that this destination's money is spent from, returned to, or added to. Transfers have none.
    /// </summary>
    public required IReadOnlyCollection<CreateFundAmountModel> FundAssignments { get; init; }
}
