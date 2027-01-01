using Models.Locations;

namespace Models.Transactions.Create;

/// <summary>
/// Model representing a request for the account or location that an account transaction takes money from
/// </summary>
public sealed class CreateAccountTransactionSourceModel
{
    /// <summary>
    /// ID of the account, when the money comes from an account
    /// </summary>
    public Guid? AccountId { get; init; }

    /// <summary>
    /// Location, when the money comes from a location
    /// </summary>
    public LocationInputModel? Location { get; init; }

    /// <summary>
    /// Built-in party, when the money comes from neither an account nor a location
    /// </summary>
    public BuiltInPartyModel? BuiltInParty { get; init; }
}
