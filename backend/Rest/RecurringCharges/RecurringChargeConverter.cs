using Domain.Accounts;
using Domain.Funds;
using Domain.Locations;
using Domain.RecurringCharges;
using Domain.RecurringCharges.Queries;
using Domain.Transactions;
using Domain.Transactions.Accounts;
using Models.RecurringCharges;
using Rest.Locations;

namespace Rest.RecurringCharges;

/// <summary>
/// Converts Recurring Charges between their Domain and API representations.
/// </summary>
public sealed class RecurringChargeConverter(
    IAccountRepository accountRepository,
    IFundRepository fundRepository,
    ITransactionRepository transactionRepository,
    LocationRequestConverter locationRequestConverter)
{
    /// <summary>
    /// Converts a Recurring Charge to its API model.
    /// </summary>
    public RecurringChargeModel ToModel(RecurringChargeDetails details) => new()
    {
        Id = details.RecurringCharge.Id.Value,
        Destinations = details.RecurringCharge.Destinations.Select(ToModel).ToList(),
        AccountId = details.RecurringCharge.Account.Id.Value,
        AccountName = details.RecurringCharge.Account.Name,
        Amount = details.RecurringCharge.Amount,
        AverageMonthlyAmount = details.AverageMonthlyAmount,
        Funds = details.FundAmounts.Select(fund => new RecurringChargeFundModel
        {
            FundId = fund.FundId.Value,
            ExpectedAmount = fund.ExpectedAmount,
            MonthlyAmount = fund.AverageMonthlyAmount,
        }).ToList(),
        IntervalCount = details.RecurringCharge.Interval.Count,
        IntervalUnit = ToModel(details.RecurringCharge.Interval.Unit),
        NextDate = details.Schedule.NextDate,
        LastPayment = details.Payments.Select(ToModel).FirstOrDefault(),
    };

    /// <summary>
    /// Converts a Recurring Charge to its API model, with its history and the dates outstanding up to the provided one.
    /// </summary>
    public RecurringChargeDetailModel ToDetailModel(RecurringChargeDetails details, DateOnly through)
    {
        RecurringChargeModel model = ToModel(details);
        return new RecurringChargeDetailModel
        {
            Id = model.Id,
            Destinations = model.Destinations,
            AccountId = model.AccountId,
            AccountName = model.AccountName,
            Amount = model.Amount,
            AverageMonthlyAmount = model.AverageMonthlyAmount,
            Funds = model.Funds,
            IntervalCount = model.IntervalCount,
            IntervalUnit = model.IntervalUnit,
            NextDate = model.NextDate,
            LastPayment = model.LastPayment,
            Payments = details.Payments.Select(ToModel).ToList(),
            SkippedDates = details.RecurringCharge.Skips
                .Select(skip => skip.Date)
                .Where(details.RecurringCharge.IsScheduled)
                .OrderDescending()
                .ToList(),
            OutstandingDates = details.Schedule.GetOutstandingDates(through),
        };
    }

    /// <summary>
    /// Converts a date that a Recurring Charge is still expected on to its API model.
    /// </summary>
    public RecurringChargeOccurrenceModel ToModel(RecurringChargeOccurrence occurrence) => new()
    {
        RecurringCharge = ToModel(occurrence.Details),
        Date = occurrence.Date,
    };

    /// <summary>
    /// Converts a suggested Recurring Charge to its API model.
    /// </summary>
    public RecurringChargeSuggestionModel ToModel(RecurringChargeSuggestion suggestion) => new()
    {
        Destinations = suggestion.LastPayment.Destinations.Select(destination => new RecurringChargeDestinationModel
        {
            AccountId = destination.AccountId?.Value,
            LocationId = destination.LocationId?.Value,
            Name = destination.Name,
            FundId = destination.FundId.Value,
            FundName = destination.FundName,
            Amount = suggestion.Amount == null ? null : destination.Amount,
        }).ToList(),
        AccountId = suggestion.LastPayment.AccountId.Value,
        AccountName = suggestion.LastPayment.AccountName,
        Amount = suggestion.Amount,
        LastAmount = suggestion.LastPayment.Amount,
        LastDate = suggestion.LastPayment.Date,
        IntervalCount = suggestion.Interval.Count,
        IntervalUnit = ToModel(suggestion.Interval.Unit),
        NextDate = suggestion.NextDate,
        TransactionIds = suggestion.Payments.Select(payment => payment.TransactionId.Value).ToList(),
    };

    /// <summary>
    /// Converts a create model to a Domain request, or returns null along with errors when it refers to something missing.
    /// </summary>
    public CreateRecurringChargeRequest? ToCreateRequest(CreateRecurringChargeModel model, Dictionary<string, string[]> errors)
    {
        UpdateRecurringChargeRequest? request = ToUpdateRequest(model, errors);
        List<AccountTransaction> pastPayments = [];
        foreach (Guid transactionId in model.TransactionIds)
        {
            if (transactionRepository.TryGetById(transactionId, out Transaction? transaction) && transaction is AccountTransaction payment)
            {
                pastPayments.Add(payment);
                continue;
            }
            errors[nameof(model.TransactionIds)] = [$"Spending with ID {transactionId} was not found."];
        }
        return request == null || errors.Count > 0 ? null : new CreateRecurringChargeRequest
        {
            Account = request.Account,
            Destinations = request.Destinations,
            Interval = request.Interval,
            NextDate = request.NextDate,
            PastPayments = pastPayments,
        };
    }

    /// <summary>
    /// Converts an update model to a Domain request, or returns null along with errors when it refers to something missing.
    /// </summary>
    public UpdateRecurringChargeRequest? ToUpdateRequest(UpdateRecurringChargeModel model, Dictionary<string, string[]> errors)
    {
        if (!accountRepository.TryGetById(model.AccountId, out Account? account))
        {
            errors.Add(nameof(model.AccountId), [$"Account with ID {model.AccountId} was not found."]);
        }
        var destinations = model.Destinations
            .Select((destination, index) => ToDestination(destination, $"{nameof(model.Destinations)}[{index}]", errors))
            .OfType<RecurringChargeDestination>()
            .ToList();
        return account == null || errors.Count > 0 ? null : new UpdateRecurringChargeRequest
        {
            Account = account,
            Destinations = destinations,
            Interval = new RecurringChargeInterval(
                model.IntervalCount,
                model.IntervalUnit == RecurringChargeIntervalUnitModel.Week ? RecurringChargeIntervalUnit.Week : RecurringChargeIntervalUnit.Month),
            NextDate = model.NextDate,
        };
    }

    private static RecurringChargeDestinationModel ToModel(RecurringChargeDestination destination) => new()
    {
        AccountId = destination.Account?.Id.Value,
        LocationId = destination.Location?.Id.Value,
        Name = destination.Name,
        FundId = destination.Fund.Id.Value,
        FundName = destination.Fund.Name,
        Amount = destination.Amount,
    };

    private RecurringChargeDestination? ToDestination(
        RecurringChargeDestinationInputModel model,
        string path,
        Dictionary<string, string[]> errors)
    {
        Account? account = null;
        Location? location = null;
        if (model.AccountId == null == (model.Location == null))
        {
            errors[path] = ["Either an account or a location is required."];
        }
        else if (model.AccountId is Guid accountId)
        {
            if (!accountRepository.TryGetById(accountId, out account))
            {
                errors[$"{path}.{nameof(model.AccountId)}"] = [$"Account with ID {accountId} was not found."];
            }
        }
        else
        {
            location = locationRequestConverter.GetLocation(model.Location, $"{path}.{nameof(model.Location)}", errors);
        }
        if (!fundRepository.TryGetById(model.FundId, out Fund? fund))
        {
            errors[$"{path}.{nameof(model.FundId)}"] = [$"Fund with ID {model.FundId} was not found."];
        }
        return fund == null || (account == null && location == null) ? null : new RecurringChargeDestination(account, location, fund, model.Amount);
    }

    private static RecurringChargePaymentModel ToModel(RecurringChargePayment payment) => new()
    {
        TransactionId = payment.TransactionId.Value,
        DueDate = payment.DueDate,
        Date = payment.Date,
        Amount = payment.Amount,
    };

    private static RecurringChargeIntervalUnitModel ToModel(RecurringChargeIntervalUnit unit) =>
        unit == RecurringChargeIntervalUnit.Week ? RecurringChargeIntervalUnitModel.Week : RecurringChargeIntervalUnitModel.Month;
}
