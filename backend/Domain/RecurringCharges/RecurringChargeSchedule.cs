namespace Domain.RecurringCharges;

/// <summary>
/// Dates that a <see cref="RecurringCharge"/> is still expected on
/// </summary>
public sealed class RecurringChargeSchedule(RecurringCharge recurringCharge, IReadOnlyCollection<DateOnly> paidDates)
{
    /// <summary>
    /// Earliest date that was neither paid nor skipped, which can be in the past, or null when the charge has ended
    /// </summary>
    public DateOnly? NextDate => GetOutstandingDates().Select(date => (DateOnly?)date).FirstOrDefault();

    /// <summary>
    /// Gets the dates that were neither paid nor skipped, up to and including the provided one
    /// </summary>
    public IReadOnlyCollection<DateOnly> GetOutstandingDates(DateOnly through) =>
        GetOutstandingDates().TakeWhile(date => date <= through).ToList();

    private IEnumerable<DateOnly> GetOutstandingDates() =>
        recurringCharge.GetScheduledDates().Where(date => !paidDates.Contains(date) && !recurringCharge.IsSkipped(date));
}
