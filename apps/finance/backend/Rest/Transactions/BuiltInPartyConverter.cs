using Domain.Transactions.Accounts;
using Models.Transactions;

namespace Rest.Transactions;

/// <summary>
/// Converts built-in parties between the Domain and the API.
/// </summary>
internal static class BuiltInPartyConverter
{
    /// <summary>
    /// Converts an optional Domain built-in party to its API model.
    /// </summary>
    public static BuiltInPartyModel? ToModel(BuiltInParty? party) => party switch
    {
        null => null,
        BuiltInParty.InterestOrDividends => BuiltInPartyModel.InterestOrDividends,
        BuiltInParty.CashBack => BuiltInPartyModel.CashBack,
        BuiltInParty.Gift => BuiltInPartyModel.Gift,
        BuiltInParty.Fees => BuiltInPartyModel.Fees,
        _ => throw new InvalidOperationException($"Unrecognized built-in party: {party}"),
    };

    /// <summary>
    /// Converts an optional API built-in party to the Domain.
    /// </summary>
    public static BuiltInParty? ToDomain(BuiltInPartyModel? party) => party switch
    {
        null => null,
        BuiltInPartyModel.InterestOrDividends => BuiltInParty.InterestOrDividends,
        BuiltInPartyModel.CashBack => BuiltInParty.CashBack,
        BuiltInPartyModel.Gift => BuiltInParty.Gift,
        BuiltInPartyModel.Fees => BuiltInParty.Fees,
        _ => throw new InvalidOperationException($"Unrecognized built-in party: {party}"),
    };
}
