using System.Diagnostics.CodeAnalysis;
using Domain.Accounts;
using Domain.Transactions.Accounts;
using Domain.Validation;

namespace Domain.RecurringCharges;

/// <summary>
/// Service for managing Recurring Charges
/// </summary>
public sealed class RecurringChargeService(IRecurringChargeRepository recurringChargeRepository)
{
    private const int MaximumIntervalCount = 120;

    // A mistyped year would make a charge due on every date since
    private static readonly DateOnly MinimumNextDate = new(2000, 1, 1);
    private static readonly DateOnly MaximumNextDate = new(2100, 12, 31);

    private static readonly ValidationErrorPath DatePath = new("Date");
    private static readonly ValidationErrorPath NextDatePath = new(nameof(UpdateRecurringChargeRequest.NextDate));

    /// <summary>
    /// Attempts to create a new Recurring Charge, linking it to the payments that were already made
    /// </summary>
    public bool TryCreate(
        CreateRecurringChargeRequest request,
        [NotNullWhen(true)] out RecurringCharge? recurringCharge,
        out IEnumerable<ValidationError> errors)
    {
        recurringCharge = null;
        errors = Validate(request)
            .Concat(ValidateNextDate(request.NextDate, request.PastPayments.Select(payment => payment.Date)))
            .Concat(ValidatePastPayments(request))
            .ToList();
        if (errors.Any())
        {
            return false;
        }
        recurringCharge = new RecurringCharge(request);
        var paidDates = request.PastPayments.Select(payment => payment.Date).Order().ToList();
        foreach (AccountTransaction payment in request.PastPayments)
        {
            payment.LinkToRecurringCharge(recurringCharge.Id, payment.Date);
        }
        foreach (DateOnly missedDate in GetMissedDates(paidDates, request.Interval))
        {
            recurringCharge.Skip(missedDate);
        }
        recurringChargeRepository.Add(recurringCharge);
        return true;
    }

    /// <summary>
    /// Attempts to update a Recurring Charge
    /// </summary>
    public bool TryUpdate(
        RecurringCharge recurringCharge,
        UpdateRecurringChargeRequest request,
        out IEnumerable<ValidationError> errors)
    {
        errors = Validate(request).Concat(ValidateNextDate(request.NextDate, recurringChargeRepository.GetPaidDates(recurringCharge.Id))).ToList();
        if (errors.Any())
        {
            return false;
        }
        // Starting over from the same date would move charges on the 31st to wherever the last short month put them
        if (request.Interval != recurringCharge.Interval || request.NextDate != GetNextDate(recurringCharge))
        {
            recurringCharge.StartDate = request.NextDate;
        }
        recurringCharge.Unskip(request.NextDate);
        // One that ended is due again when an earlier date is, but starting after it ended means that it goes on
        if (request.NextDate > recurringCharge.EndDate)
        {
            recurringCharge.EndDate = null;
        }
        recurringCharge.Account = request.Account;
        recurringCharge.SetDestinations(request.Destinations);
        recurringCharge.Interval = request.Interval;
        return true;
    }

    /// <summary>
    /// Attempts to record that a Recurring Charge didn't happen on one of its dates
    /// </summary>
    public bool TrySkip(RecurringCharge recurringCharge, DateOnly date, out IEnumerable<ValidationError> errors)
    {
        errors = ValidateOutstanding(recurringCharge, date, recurringChargeRepository.GetPaidDates(recurringCharge.Id), DatePath);
        if (errors.Any())
        {
            return false;
        }
        recurringCharge.Skip(date);
        return true;
    }

    /// <summary>
    /// Attempts to make a Recurring Charge expected again on a date that was skipped
    /// </summary>
    public static bool TryUnskip(RecurringCharge recurringCharge, DateOnly date, out IEnumerable<ValidationError> errors)
    {
        errors = recurringCharge.IsSkipped(date) ? [] : [new ValidationError(DatePath, "This date wasn't skipped")];
        if (errors.Any())
        {
            return false;
        }
        recurringCharge.Unskip(date);
        return true;
    }

    /// <summary>
    /// Attempts to end a Recurring Charge, so it isn't expected on any date that is still outstanding
    /// </summary>
    public bool TryEnd(RecurringCharge recurringCharge, out IEnumerable<ValidationError> errors)
    {
        DateOnly? nextDate = GetNextDate(recurringCharge);
        errors = nextDate == null ? [new ValidationError(ValidationErrorPath.Empty, "This recurring charge has already ended")] : [];
        if (nextDate == null)
        {
            return false;
        }
        recurringCharge.EndDate = nextDate.Value.AddDays(-1);
        return true;
    }

    /// <summary>
    /// Attempts to start a Recurring Charge that ended again
    /// </summary>
    public bool TryResume(RecurringCharge recurringCharge, DateOnly nextDate, out IEnumerable<ValidationError> errors)
    {
        errors = recurringCharge.EndDate == null
            ? [new ValidationError(ValidationErrorPath.Empty, "This recurring charge hasn't ended")]
            : nextDate <= recurringCharge.EndDate
                ? [new ValidationError(NextDatePath, "The next date must be after the recurring charge ended")]
                : ValidateNextDate(nextDate, recurringChargeRepository.GetPaidDates(recurringCharge.Id)).ToList();
        if (errors.Any())
        {
            return false;
        }
        recurringCharge.EndDate = null;
        recurringCharge.StartDate = nextDate;
        recurringCharge.Unskip(nextDate);
        return true;
    }

    /// <summary>
    /// Deletes a Recurring Charge, leaving the Transactions that paid it
    /// </summary>
    public void Delete(RecurringCharge recurringCharge) => recurringChargeRepository.Delete(recurringCharge);

    /// <summary>
    /// Validates that a date is one that the Recurring Charge is still expected on
    /// </summary>
    internal static IReadOnlyCollection<ValidationError> ValidateOutstanding(
        RecurringCharge recurringCharge,
        DateOnly date,
        IReadOnlyCollection<DateOnly> paidDates,
        ValidationErrorPath path)
    {
        if (!recurringCharge.IsScheduled(date))
        {
            return [new ValidationError(path, "The recurring charge isn't expected on this date")];
        }
        if (recurringCharge.IsSkipped(date))
        {
            return [new ValidationError(path, "The recurring charge was skipped on this date")];
        }
        return paidDates.Contains(date)
            ? [new ValidationError(path, "Another transaction already paid the recurring charge on this date")]
            : [];
    }

    /// <summary>
    /// Finds the dates between past payments that had none, so a charge that doesn't always happen isn't mistaken for one
    /// that does
    /// </summary>
    private static List<DateOnly> GetMissedDates(List<DateOnly> paidDates, RecurringChargeInterval interval)
    {
        if (paidDates.Count == 0)
        {
            return [];
        }
        int tolerance = (interval.AddTo(paidDates[0], 1).DayNumber - paidDates[0].DayNumber) / 2;
        List<DateOnly> missedDates = [];
        for (int times = 1; interval.AddTo(paidDates[0], times) < paidDates[^1]; times++)
        {
            DateOnly date = interval.AddTo(paidDates[0], times);
            if (!paidDates.Exists(paidDate => Math.Abs(paidDate.DayNumber - date.DayNumber) <= tolerance))
            {
                missedDates.Add(date);
            }
        }
        return missedDates;
    }

    private static List<ValidationError> Validate(UpdateRecurringChargeRequest request)
    {
        List<ValidationError> errors = [];
        if (!request.Account.Type.IsTracked())
        {
            errors.Add(new ValidationError(new ValidationErrorPath(nameof(request.Account)), "Recurring charges can only be paid from tracked accounts"));
        }
        errors.AddRange(ValidateDestinations(request.Destinations));
        if (request.Interval.Count is < 1 or > MaximumIntervalCount)
        {
            errors.Add(new ValidationError(
                new ValidationErrorPath(nameof(request.Interval)),
                $"The number of weeks or months must be from 1 to {MaximumIntervalCount}"));
        }
        return errors;
    }

    private static IEnumerable<ValidationError> ValidateNextDate(DateOnly nextDate, IEnumerable<DateOnly> paidDates)
    {
        if (nextDate < MinimumNextDate || nextDate > MaximumNextDate)
        {
            yield return new ValidationError(NextDatePath, $"The next date must be from {MinimumNextDate.Year} to {MaximumNextDate.Year}");
        }
        if (paidDates.Contains(nextDate))
        {
            yield return new ValidationError(NextDatePath, "The recurring charge was already paid on this date");
        }
    }

    private static IEnumerable<ValidationError> ValidateDestinations(IReadOnlyList<RecurringChargeDestination> destinations)
    {
        ValidationErrorPath path = new(nameof(UpdateRecurringChargeRequest.Destinations));
        if (destinations.Count == 0)
        {
            yield return new ValidationError(path, "At least one account or location is required");
        }
        if (destinations.DistinctBy(destination => destination.PartyId).Count() != destinations.Count)
        {
            yield return new ValidationError(path, "The same account or location cannot be used more than once");
        }
        if (destinations.Any(destination => destination.Account?.Type.IsTracked() == true))
        {
            yield return new ValidationError(path, "Money sent to a tracked account isn't spent");
        }
        if (destinations.Any(destination => destination.Fund.IsUnassignedFund))
        {
            yield return new ValidationError(path, "Cannot spend money from the unassigned fund");
        }
        if (destinations.Any(destination => destination.Amount <= 0))
        {
            yield return new ValidationError(path, "The amount must be positive");
        }
        if (destinations.Select(destination => destination.Amount == null).Distinct().Count() > 1)
        {
            yield return new ValidationError(path, "Either every amount or none can be different every time");
        }
    }

    private static List<ValidationError> ValidatePastPayments(CreateRecurringChargeRequest request)
    {
        ValidationErrorPath path = new(nameof(request.PastPayments));
        List<ValidationError> errors = [];
        if (request.PastPayments.Any(payment => payment.GetAmountsPaidTo(request.Destinations) == null))
        {
            errors.Add(new ValidationError(path, "Past payments must be spending at each of the recurring charge's accounts and locations"));
        }
        if (request.PastPayments.Any(payment => payment.RecurringChargeId != null))
        {
            errors.Add(new ValidationError(path, "Past payments cannot already belong to a recurring charge"));
        }
        if (request.PastPayments.DistinctBy(payment => payment.Date).Count() != request.PastPayments.Count)
        {
            errors.Add(new ValidationError(path, "Past payments must be on different dates"));
        }
        return errors;
    }

    private DateOnly? GetNextDate(RecurringCharge recurringCharge) =>
        new RecurringChargeSchedule(recurringCharge, recurringChargeRepository.GetPaidDates(recurringCharge.Id)).NextDate;
}
