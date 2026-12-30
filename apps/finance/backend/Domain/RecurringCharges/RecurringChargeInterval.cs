namespace Domain.RecurringCharges;

/// <summary>
/// How often a <see cref="RecurringCharge"/> happens, as a number of weeks or months
/// </summary>
public sealed record RecurringChargeInterval(int Count, RecurringChargeIntervalUnit Unit)
{
    /// <summary>
    /// How many times this interval fits in an average month
    /// </summary>
    public decimal TimesPerMonth => Unit == RecurringChargeIntervalUnit.Week ? 52m / 12m / Count : 1m / Count;

    /// <summary>
    /// Gets the date a number of intervals after the provided one. Counting from the first date keeps charges on the 31st
    /// there after a shorter month.
    /// </summary>
    public DateOnly AddTo(DateOnly date, int times) => Unit == RecurringChargeIntervalUnit.Week
        ? date.AddDays(7 * Count * times)
        : date.AddMonths(Count * times);
}

/// <summary>
/// Units that the time between charges is counted in
/// </summary>
public enum RecurringChargeIntervalUnit
{
    /// <summary>
    /// Weeks
    /// </summary>
    Week,

    /// <summary>
    /// Months
    /// </summary>
    Month,
}
