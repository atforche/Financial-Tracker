using Domain.AccountingPeriods;
using Domain.Accounts;
using Domain.Transactions;

namespace Domain.Locations.Queries;

/// <summary>
/// One payment from an Account to a Location. The Transaction may have paid other places too.
/// </summary>
public sealed record LocationPayment(
    LocationId LocationId,
    string LocationName,
    AccountId AccountId,
    string AccountName,
    TransactionId TransactionId,
    AccountingPeriodId AccountingPeriodId,
    DateOnly Date,
    decimal Amount,
    int DestinationCount);

/// <summary>
/// A payment that an Accounting Period will likely have, because each of the two before it had one around the same day.
/// </summary>
public sealed record UsualSpending(LocationPayment LastPayment, DateOnly ExpectedDate, bool IsAmountRepeated)
{
    /// <summary>
    /// Number of days that the last payment can be from the same day a month after the one before it
    /// </summary>
    private const int MaximumDayDifference = 5;

    /// <summary>
    /// Builds the usual spending at a Location from all payments to it in an Accounting Period and the two before it, or
    /// returns null when there isn't any or it was already entered.
    /// </summary>
    internal static UsualSpending? Create(
        IEnumerable<LocationPayment> payments,
        AccountingPeriodId accountingPeriodId,
        AccountingPeriodId lastPeriodId,
        AccountingPeriodId previousPeriodId)
    {
        ILookup<AccountingPeriodId, LocationPayment> byPeriod = payments.ToLookup(payment => payment.AccountingPeriodId);
        // Several payments in a month don't say which one to expect, and a split one isn't only about this Location
        if (byPeriod[accountingPeriodId].Any() ||
            byPeriod[lastPeriodId].ToList() is not [{ DestinationCount: 1 } last] ||
            byPeriod[previousPeriodId].ToList() is not [{ DestinationCount: 1 } previous] ||
            Math.Abs(last.Date.DayNumber - previous.Date.AddMonths(1).DayNumber) > MaximumDayDifference)
        {
            return null;
        }
        return new UsualSpending(last, last.Date.AddMonths(1), last.Amount == previous.Amount);
    }
}
