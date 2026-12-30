using Domain.Accounts;
using Domain.Locations;

namespace Domain.RecurringCharges;

/// <summary>
/// Entity class representing spending that happens on a regular schedule.
/// </summary>
/// <remarks>
/// Only the schedule is stored, not which date comes next. A scheduled date is outstanding until a Transaction is linked
/// to it or it is skipped, so deleting that Transaction makes it outstanding again.
/// </remarks>
public sealed class RecurringCharge : Entity<RecurringChargeId>
{
    /// <summary>
    /// Last year to schedule charges in, which leaves room to work out the date after any of them
    /// </summary>
    private const int MaximumYear = 9900;

    private readonly List<RecurringChargeDestination> _destinations = [];
    private readonly List<RecurringChargeSkip> _skips = [];

    /// <summary>
    /// Account that usually pays this charge
    /// </summary>
    public Account Account { get; internal set; }

    /// <summary>
    /// Accounts and locations that this charge sends money to
    /// </summary>
    public IReadOnlyList<RecurringChargeDestination> Destinations => _destinations;

    /// <summary>
    /// Amount to expect altogether, or null when it is different every time
    /// </summary>
    public decimal? Amount => _destinations.Exists(destination => destination.Amount == null)
        ? null
        : _destinations.Sum(destination => destination.Amount);

    /// <summary>
    /// How often this charge happens
    /// </summary>
    public RecurringChargeInterval Interval { get; internal set; }

    /// <summary>
    /// First date of the current schedule
    /// </summary>
    public DateOnly StartDate { get; internal set; }

    /// <summary>
    /// Last date that this charge can happen on, or null while it is ongoing
    /// </summary>
    public DateOnly? EndDate { get; internal set; }

    /// <summary>
    /// Dates this charge was expected but didn't happen
    /// </summary>
    public IReadOnlyCollection<RecurringChargeSkip> Skips => _skips;

    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    internal RecurringCharge(CreateRecurringChargeRequest request)
        : base(new RecurringChargeId(Guid.NewGuid()))
    {
        Account = request.Account;
        _destinations.AddRange(request.Destinations);
        Interval = request.Interval;
        StartDate = request.NextDate;
    }

    /// <summary>
    /// Gets the dates this charge is scheduled for, whether or not they were paid or skipped. Practically never
    /// stops for an ongoing charge.
    /// </summary>
    public IEnumerable<DateOnly> GetScheduledDates()
    {
        for (int times = 0; ; times++)
        {
            DateOnly date = Interval.AddTo(StartDate, times);
            if (date > EndDate || date.Year > MaximumYear)
            {
                yield break;
            }
            yield return date;
        }
    }

    /// <summary>
    /// Determines whether this charge is scheduled for the provided date
    /// </summary>
    public bool IsScheduled(DateOnly date) => GetScheduledDates().TakeWhile(scheduled => scheduled <= date).Contains(date);

    /// <summary>
    /// Determines whether this charge was skipped on the provided date
    /// </summary>
    public bool IsSkipped(DateOnly date) => _skips.Exists(skip => skip.Date == date);

    /// <summary>
    /// Changes where this charge sends money
    /// </summary>
    internal void SetDestinations(IEnumerable<RecurringChargeDestination> destinations)
    {
        _destinations.Clear();
        _destinations.AddRange(destinations);
    }

    /// <summary>
    /// Sends money to the target instead of the source, adding up the amounts when this charge already goes to both. The
    /// larger one's fund is kept.
    /// </summary>
    internal void ReplaceLocation(Location source, Location target) =>
        SetDestinations(_destinations
            .GroupBy(destination => destination.Location?.Id == source.Id ? target.Id.Value : destination.PartyId)
            .Select(merged =>
            {
                RecurringChargeDestination largest = merged.MaxBy(destination => destination.Amount)!;
                return new RecurringChargeDestination(
                    largest.Account,
                    largest.Location == null ? null : largest.Location.Id == source.Id ? target : largest.Location,
                    largest.Fund,
                    largest.Amount == null ? null : merged.Sum(destination => destination.Amount));
            })
            .ToList());

    /// <summary>
    /// Records that this charge didn't happen on the provided date
    /// </summary>
    internal void Skip(DateOnly date) => _skips.Add(new RecurringChargeSkip(date));

    /// <summary>
    /// Makes this charge expected again on a date that was skipped
    /// </summary>
    internal void Unskip(DateOnly date) => _ = _skips.RemoveAll(skip => skip.Date == date);

    /// <summary>
    /// Constructs a default instance of this class
    /// </summary>
    private RecurringCharge()
        : base()
    {
        Account = null!;
        Interval = null!;
    }
}

/// <summary>
/// Date that a <see cref="RecurringCharge"/> was expected but didn't happen
/// </summary>
public sealed record RecurringChargeSkip(DateOnly Date);

/// <summary>
/// Value object class representing the ID of a <see cref="RecurringCharge"/>
/// </summary>
public sealed record RecurringChargeId : EntityId
{
    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    internal RecurringChargeId(Guid value)
        : base(value)
    {
    }
}
