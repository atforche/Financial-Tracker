using Models.Accounts;
using Models.Locations;

namespace Models.Transactions.Types;

/// <summary>
/// Model representing the account or location that an account transaction takes money from
/// </summary>
public sealed class AccountTransactionSourceModel
{
    /// <summary>
    /// Account for this source, or null when the money comes from elsewhere
    /// </summary>
    public AccountBalanceEventModel? Account { get; init; }

    /// <summary>
    /// Location for this source, or null when the money comes from elsewhere
    /// </summary>
    public LocationWithAmountModel? Location { get; init; }

    /// <summary>
    /// Built-in party, or null when the money comes from an account or a location
    /// </summary>
    public BuiltInPartyModel? BuiltInParty { get; init; }
}
