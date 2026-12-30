using Domain.Funds;
using Domain.Transactions;

namespace Domain.RecurringCharges.Queries;

/// <summary>
/// Transaction that paid a <see cref="RecurringCharge"/>. The amounts are what each of the charge's destinations got, or null
/// when the charge has gone elsewhere since
/// </summary>
public sealed record RecurringChargePayment(
    RecurringChargeId RecurringChargeId,
    DateOnly DueDate,
    TransactionId TransactionId,
    DateOnly Date,
    decimal Amount,
    IReadOnlyList<decimal>? DestinationAmounts);

/// <summary>
/// What a <see cref="RecurringCharge"/> takes from one of the Funds that pay for it, or null while the amount isn't known
/// </summary>
public sealed record RecurringChargeFundAmount(FundId FundId, decimal? ExpectedAmount, decimal? AverageMonthlyAmount);

/// <summary>
/// <see cref="RecurringCharge"/> with its payments and what they say about it
/// </summary>
public sealed class RecurringChargeDetails
{
    /// <summary>
    /// Number of latest payments that the expected amount of a varying charge goes by
    /// </summary>
    private const int AveragedPaymentCount = 6;

    /// <summary>
    /// Number of dates that must be paid or skipped before they say how often the charge really happens
    /// </summary>
    private const int MinimumHistoryCount = 4;

    /// <summary>
    /// Number of latest dates that say how often the charge really happens
    /// </summary>
    private const int MaximumHistoryCount = 26;

    /// <summary>
    /// Recurring Charge being described
    /// </summary>
    public RecurringCharge RecurringCharge { get; }

    /// <summary>
    /// Payments of the Recurring Charge, latest first
    /// </summary>
    public IReadOnlyList<RecurringChargePayment> Payments { get; }

    /// <summary>
    /// Dates that the Recurring Charge is still expected on
    /// </summary>
    public RecurringChargeSchedule Schedule { get; }

    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    internal RecurringChargeDetails(RecurringCharge recurringCharge, IEnumerable<RecurringChargePayment> payments)
    {
        RecurringCharge = recurringCharge;
        Payments = payments.OrderByDescending(payment => payment.DueDate).ToList();
        Schedule = new RecurringChargeSchedule(recurringCharge, Payments.Select(payment => payment.DueDate).ToHashSet());
    }

    /// <summary>
    /// Amount to expect: the usual one, or the average of the latest payments when it varies, or null before there are any
    /// </summary>
    public decimal? ExpectedAmount => RecurringCharge.Amount ?? (Payments.Count == 0
        ? null
        : Math.Round(Payments.Take(AveragedPaymentCount).Average(payment => payment.Amount), 2));

    /// <summary>
    /// What this charge comes to per month on average, leaving out the share of dates it is usually skipped on
    /// </summary>
    public decimal? AverageMonthlyAmount => GetMonthlyAverage(ExpectedAmount);

    /// <summary>
    /// What this charge takes from each of the Funds that pay for it
    /// </summary>
    public IReadOnlyList<RecurringChargeFundAmount> FundAmounts => RecurringCharge.Destinations
        .Select((destination, index) => (destination.Fund, Amount: GetExpectedAmount(destination, index)))
        .GroupBy(destination => destination.Fund.Id)
        .Select(fund =>
        {
            decimal? expected = fund.Any(destination => destination.Amount == null) ? null : fund.Sum(destination => destination.Amount);
            return new RecurringChargeFundAmount(fund.Key, expected, GetMonthlyAverage(expected));
        })
        .ToList();

    private decimal? GetExpectedAmount(RecurringChargeDestination destination, int index)
    {
        if (destination.Amount != null || RecurringCharge.Destinations.Count == 1)
        {
            return destination.Amount ?? ExpectedAmount;
        }
        var amounts = Payments.Take(AveragedPaymentCount)
            .Select(payment => payment.DestinationAmounts?[index])
            .OfType<decimal>()
            .ToList();
        return amounts.Count == 0 ? null : Math.Round(amounts.Average(), 2);
    }

    private decimal? GetMonthlyAverage(decimal? amount) => amount * RecurringCharge.Interval.TimesPerMonth * GetPaidShare() is decimal average
        ? Math.Round(average, 2)
        : null;

    private decimal GetPaidShare()
    {
        var history = Payments.Select(payment => (Date: payment.DueDate, IsPaid: true))
            .Concat(RecurringCharge.Skips.Select(skip => (skip.Date, IsPaid: false)))
            .OrderByDescending(date => date.Date)
            .Take(MaximumHistoryCount)
            .ToList();
        return history.Count < MinimumHistoryCount ? 1 : (decimal)history.Count(date => date.IsPaid) / history.Count;
    }
}

/// <summary>
/// One date that a <see cref="RecurringCharge"/> is still expected on
/// </summary>
public sealed record RecurringChargeOccurrence(RecurringChargeDetails Details, DateOnly Date);
