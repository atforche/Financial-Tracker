using Domain.Accounts;
using Domain.Funds;
using Domain.Locations;
using Domain.Transactions;

namespace Domain.RecurringCharges.Queries;

/// <summary>
/// One of the accounts or locations that an <see cref="UnlinkedPayment"/> sent money to, and the Fund that paid for most of it
/// </summary>
public sealed record UnlinkedPaymentDestination(
    AccountId? AccountId,
    LocationId? LocationId,
    string Name,
    FundId FundId,
    string FundName,
    decimal Amount)
{
    /// <summary>
    /// ID of the account or location
    /// </summary>
    public Guid PartyId => AccountId?.Value ?? LocationId!.Value;
}

/// <summary>
/// Spending that doesn't belong to a <see cref="RecurringCharge"/>
/// </summary>
public sealed record UnlinkedPayment(
    AccountId AccountId,
    string AccountName,
    TransactionId TransactionId,
    DateOnly Date,
    IReadOnlyList<UnlinkedPaymentDestination> Destinations)
{
    /// <summary>
    /// Amount paid altogether
    /// </summary>
    public decimal Amount { get; } = Destinations.Sum(destination => destination.Amount);
}

/// <summary>
/// Payments that look like a <see cref="RecurringCharge"/> which isn't set up yet
/// </summary>
/// <param name="Payments">Payments that look like the charge, earliest first</param>
/// <param name="Amount">Amount to expect, or null when it seems to be different every time</param>
/// <param name="Interval">How often the charge seems to happen</param>
/// <param name="NextDate">Next date to expect the charge</param>
public sealed record RecurringChargeSuggestion(
    IReadOnlyList<UnlinkedPayment> Payments,
    decimal? Amount,
    RecurringChargeInterval Interval,
    DateOnly NextDate)
{
    private const int WeeklyPaymentCount = 4;
    private const int MonthlyPaymentCount = 3;

    /// <summary>
    /// Number of weekly payments that there must be for each one that was a day off
    /// </summary>
    private const int PaymentsPerShiftedDay = 6;

    /// <summary>
    /// Number of days that a monthly payment can be from the same day a month after the one before it
    /// </summary>
    private const int MaximumDayDifference = 5;

    /// <summary>
    /// Number of days that a payment of the same amount can be from the same day a month after the one before it
    /// </summary>
    private const int MaximumSameAmountDayDifference = 7;

    /// <summary>
    /// Number of days after a payment was expected that the charge seems to have stopped
    /// </summary>
    private const int MaximumDaysLate = 14;

    /// <summary>
    /// Number of months of payments that show what happens monthly or more often
    /// </summary>
    private const int RecentMonthCount = 6;

    /// <summary>
    /// Number of payments several months apart that are a pattern however much else is spent at the same place
    /// </summary>
    private const int CertainPaymentCount = 3;

    private static readonly RecurringChargeInterval Weekly = new(1, RecurringChargeIntervalUnit.Week);
    private static readonly RecurringChargeInterval FourWeekly = new(4, RecurringChargeIntervalUnit.Week);
    private static readonly RecurringChargeInterval Monthly = new(1, RecurringChargeIntervalUnit.Month);

    /// <summary>
    /// Longer times between charges to look for, the most frequent first
    /// </summary>
    private static readonly IReadOnlyList<RecurringChargeInterval> LongIntervals =
        [.. new[] { 3, 6, 12, 36 }.Select(count => new RecurringChargeInterval(count, RecurringChargeIntervalUnit.Month))];

    /// <summary>
    /// Number of months of payments to go by, which has room for two of the least frequent charges and the time since
    /// </summary>
    public const int HistoryMonthCount = (36 * 2) + 1;

    /// <summary>
    /// Latest payment, which says the most about the next one
    /// </summary>
    public UnlinkedPayment LastPayment => Payments[^1];

    /// <summary>
    /// Finds the charges that payments to the same place seem to be, going by those and the charges it already has
    /// </summary>
    internal static IReadOnlyCollection<RecurringChargeSuggestion> Find(
        IEnumerable<UnlinkedPayment> payments,
        IReadOnlyCollection<RecurringCharge> existing,
        DateOnly today)
    {
        // Any payment could belong to a charge whose amount varies
        if (existing.Any(charge => charge.Amount == null))
        {
            return [];
        }
        var all = payments
            .Where(payment => !existing.Any(charge => IsSimilar(payment.Amount, charge.Amount ?? 0)))
            .OrderBy(payment => payment.Date)
            .ToList();
        var remaining = all.Where(payment => payment.Date >= today.AddMonths(-RecentMonthCount)).ToList();
        List<RecurringChargeSuggestion> suggestions = [];
        // A place can make several charges, which their amounts tell apart
        foreach (IGrouping<decimal, UnlinkedPayment> group in remaining.GroupBy(payment => payment.Amount).ToList())
        {
            // An old price's payments are left for the next step, which sees the whole history
            if (FindWithSameAmount(group.ToList()) is RecurringChargeSuggestion suggestion && suggestion.IsOngoing(today))
            {
                suggestions.Add(suggestion);
                _ = remaining.RemoveAll(suggestion.Payments.Contains);
            }
        }
        if (FindMonthly(remaining) is RecurringChargeSuggestion monthly && monthly.IsOngoing(today))
        {
            suggestions.Add(monthly);
        }
        // Older payments of the charges that were found say nothing about less frequent ones
        _ = all.RemoveAll(payment => suggestions.Exists(suggestion =>
            suggestion.Payments.Contains(payment) || suggestion.Amount is not decimal amount || IsSimilar(payment.Amount, amount)));
        return [.. suggestions, .. FindInfrequent(all).Where(suggestion => suggestion.IsOngoing(today))];
    }

    /// <summary>
    /// Finds charges that happen every few months or years
    /// </summary>
    private static IEnumerable<RecurringChargeSuggestion> FindInfrequent(List<UnlinkedPayment> payments)
    {
        // Nothing else is paid at some places, so the price can have changed without mistaking other spending for the charge
        if (FindInfrequent(payments, (earlier, later) => IsSimilar(later.Amount, earlier.Amount)) is RecurringChargeSuggestion only &&
            only.Payments.Count == payments.Count &&
            (only.Payments.Count >= CertainPaymentCount || only.Interval.Count >= 12 || payments[0].Amount == payments[^1].Amount))
        {
            return [only];
        }
        return payments.GroupBy(payment => payment.Amount)
            .Select(group => FindInfrequent(group.ToList(), (_, _) => true))
            .OfType<RecurringChargeSuggestion>()
            // Two visits are easily the same amount a few months apart, but hardly ever on the same day of another year
            .Where(suggestion => suggestion.Payments.Count >= CertainPaymentCount ||
                (suggestion.Interval.Count >= 12 && suggestion.IsPunctual));
    }

    private static RecurringChargeSuggestion? FindInfrequent(
        List<UnlinkedPayment> payments,
        Func<UnlinkedPayment, UnlinkedPayment, bool> isSameCharge) => LongIntervals
            .Select(interval => (Interval: interval, Payments: GetRun(payments, (earlier, later) =>
                IsIntervalApart(earlier, later, interval, interval.Count * 3) && isSameCharge(earlier, later))))
            .Where(run => run.Payments.Count >= 2)
            .Select(run => Create(run.Payments, run.Interval))
            .FirstOrDefault();

    private static bool IsIntervalApart(UnlinkedPayment earlier, UnlinkedPayment later, RecurringChargeInterval interval, int maximumDayDifference) =>
        Math.Abs(later.Date.DayNumber - interval.AddTo(earlier.Date, 1).DayNumber) <= Math.Min(maximumDayDifference, 20);

    /// <summary>
    /// Determines whether two amounts are close enough to be the same charge before and after its price changed
    /// </summary>
    private static bool IsSimilar(decimal amount, decimal expected) => Math.Abs(amount - expected) <= expected * 0.2m;

    /// <summary>
    /// Determines whether an amount changed by more than a price usually does from one month to the next
    /// </summary>
    private static bool IsLargeChange(decimal earlier, decimal later) => Math.Abs(later - earlier) > earlier * 0.05m;

    private static bool IsMonthApart(UnlinkedPayment earlier, UnlinkedPayment later) =>
        IsIntervalApart(earlier, later, Monthly, MaximumDayDifference);

    /// <summary>
    /// Finds a charge in payments that all have the same amount
    /// </summary>
    private static RecurringChargeSuggestion? FindWithSameAmount(List<UnlinkedPayment> payments)
    {
        List<UnlinkedPayment> fourWeeklyRun = GetRun(payments, (earlier, later) => later.Date == earlier.Date.AddDays(28));
        if (fourWeeklyRun.Count >= WeeklyPaymentCount)
        {
            return Create(fourWeeklyRun, FourWeekly);
        }
        return FindWeekly(payments)
            ?? FindSameAmountMonthly(payments);
    }

    /// <summary>
    /// Finds a charge that happens on one day of the week, though not every week and now and then a day off
    /// </summary>
    private static RecurringChargeSuggestion? FindWeekly(List<UnlinkedPayment> payments)
    {
        DayOfWeek usualDay = payments.GroupBy(payment => payment.Date.DayOfWeek).MaxBy(group => group.Count())!.Key;
        // The payments' dates as if each was on the usual day, or null for one that is more than a day off
        var weeks = payments.Select(payment => Enumerable.Range(-1, 3)
            .Select(days => (DateOnly?)payment.Date.AddDays(days))
            .FirstOrDefault(date => date?.DayOfWeek == usualDay)).ToList();
        int shiftedCount = payments.Count(payment => payment.Date.DayOfWeek != usualDay);
        if (payments.Count < WeeklyPaymentCount ||
            shiftedCount * PaymentsPerShiftedDay > payments.Count ||
            weeks.Contains(null) ||
            weeks.Distinct().Count() != weeks.Count ||
            // Without any two weeks in a row, it is more likely to happen less often
            !weeks.Exists(week => weeks.Contains(week?.AddDays(7))))
        {
            return null;
        }
        return Create(payments, Weekly) with { NextDate = weeks[^1]!.Value.AddDays(7) };
    }

    private static RecurringChargeSuggestion Create(List<UnlinkedPayment> payments, RecurringChargeInterval interval) =>
        new(payments, payments[^1].Amount, interval, interval.AddTo(payments[^1].Date, 1));

    /// <summary>
    /// Finds a monthly charge in payments of the same amount. The day can be further off when there are no other payments
    /// of that amount, which would mean that the place is just visited often
    /// </summary>
    private static RecurringChargeSuggestion? FindSameAmountMonthly(List<UnlinkedPayment> payments)
    {
        List<UnlinkedPayment> run = GetRun(payments, IsMonthApart);
        if (run.Count < MonthlyPaymentCount)
        {
            run = GetRun(payments, (earlier, later) => IsIntervalApart(earlier, later, Monthly, MaximumSameAmountDayDifference));
        }
        return run.Count >= MonthlyPaymentCount && (run.Count == payments.Count || run.Zip(run.Skip(1)).All(pair => IsMonthApart(pair.First, pair.Second)))
            ? Create(run, Monthly)
            : null;
    }

    /// <summary>
    /// Finds a monthly charge in everything else that was paid at the same place, whatever the amounts
    /// </summary>
    private static RecurringChargeSuggestion? FindMonthly(List<UnlinkedPayment> payments)
    {
        List<UnlinkedPayment> run = GetRun(payments, IsMonthApart);
        // Another payment right before the first one means the place isn't only paid monthly
        if (run.Count < 2 ||
            (payments.TakeWhile(payment => payment != run[0]).LastOrDefault() is UnlinkedPayment before
                && run[0].Date.DayNumber - before.Date.DayNumber < 20))
        {
            return null;
        }
        // An amount that changed once or a little is a new price, but one that keeps changing is different every time
        var amounts = run.TakeLast(3).Select(payment => payment.Amount).ToList();
        var changes = amounts.Zip(amounts.Skip(1)).ToList();
        bool isVarying = changes.TrueForAll(change => change.First != change.Second)
            && changes.Exists(change => IsLargeChange(change.First, change.Second));
        RecurringChargeSuggestion suggestion = Create(run, Monthly);
        return isVarying ? suggestion with { Amount = null } : suggestion;
    }

    /// <summary>
    /// Gets the latest payments that each follow the one before in the provided way
    /// </summary>
    private static List<UnlinkedPayment> GetRun(List<UnlinkedPayment> payments, Func<UnlinkedPayment, UnlinkedPayment, bool> follows)
    {
        int start = payments.Count - 1;
        while (start > 0 && follows(payments[start - 1], payments[start]))
        {
            start--;
        }
        return start < 0 ? [] : payments[start..];
    }

    private bool IsPunctual => Payments.Zip(Payments.Skip(1))
        .All(pair => IsIntervalApart(pair.First, pair.Second, Interval, MaximumDayDifference));

    private bool IsOngoing(DateOnly today) =>
        today <= (Interval == Weekly ? LastPayment.Date.AddDays(28) : NextDate.AddDays(MaximumDaysLate * (Interval.Count > 1 && Interval != FourWeekly ? 2 : 1)));
}
