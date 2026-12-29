using Domain.AccountingPeriods;
using Domain.Accounts;
using Domain.Funds;
using Domain.Locations;
using Domain.Transactions;
using Domain.Transactions.Accounts;
using Domain.Transactions.BalanceAdjustments;
using Domain.Transactions.Funds;
using Models.Funds;
using Models.Locations;
using Models.Transactions;
using Models.Transactions.Create;
using Models.Transactions.Update;

namespace Rest.Transactions;

/// <summary>
/// Converts REST Transaction request models to Domain Transaction requests.
/// </summary>
public sealed class TransactionRequestConverter(
    IAccountRepository accountRepository,
    IFundRepository fundRepository,
    ILocationRepository locationRepository,
    LocationService locationService)
{
    /// <summary>
    /// Converts a REST create model to a Domain create request.
    /// </summary>
    public CreateTransactionRequest? ToCreateRequest(
        AccountingPeriod accountingPeriod,
        CreateTransactionModel model,
        Dictionary<string, string[]> errors)
    {
        CreateTransactionRequest? request = model switch
        {
            CreateAccountTransactionModel accountTransaction => BuildAccountTransactionCreateRequest(accountingPeriod, accountTransaction, errors),
            CreateFundTransactionModel fund => BuildFundCreateRequest(accountingPeriod, fund, errors),
            CreateBalanceAdjustmentModel adjustment => BuildBalanceAdjustmentCreateRequest(accountingPeriod, adjustment, errors),
            _ => null
        };
        if (request != null)
        {
            return request;
        }
        if (errors.Count == 0)
        {
            errors.Add("type", [$"Unsupported transaction request type: {model.GetType().Name}."]);
        }
        return null;
    }

    /// <summary>
    /// Converts a REST update model to a Domain update request.
    /// </summary>
    public UpdateTransactionRequest? ToUpdateRequest(
        Transaction transaction,
        UpdateTransactionModel model,
        Dictionary<string, string[]> errors)
    {
        UpdateTransactionRequest? request = (transaction, model) switch
        {
            (AccountTransaction, UpdateAccountTransactionModel accountTransaction) => BuildAccountTransactionUpdateRequest(accountTransaction, errors),
            (FundTransaction, UpdateFundTransactionModel fund) => BuildFundUpdateRequest(fund, errors),
            (BalanceAdjustment, UpdateBalanceAdjustmentModel adjustment) => BuildBalanceAdjustmentUpdateRequest(adjustment, errors),
            _ => null
        };
        if (request != null)
        {
            return request;
        }
        if (errors.Count == 0)
        {
            errors.Add("type", [$"Request type {model.GetType().Name} is not valid for transaction type {transaction.GetType().Name}."]);
        }
        return null;
    }

    private CreateAccountTransactionRequest? BuildAccountTransactionCreateRequest(
        AccountingPeriod accountingPeriod,
        CreateAccountTransactionModel model,
        Dictionary<string, string[]> errors)
    {
        AccountTransactionDetails? details = GetAccountTransactionDetails(model.Details, nameof(CreateAccountTransactionModel.Details), errors);
        return details == null ? null : new CreateAccountTransactionRequest
        {
            AccountingPeriodId = accountingPeriod.Id,
            TransactionDate = model.Date,
            Note = model.Note,
            Amount = model.Amount,
            Details = details,
        };
    }

    private UpdateAccountTransactionRequest? BuildAccountTransactionUpdateRequest(UpdateAccountTransactionModel model, Dictionary<string, string[]> errors)
    {
        AccountTransactionDetails? details = GetAccountTransactionDetails(model.Details, nameof(UpdateAccountTransactionModel.Details), errors);
        return details == null ? null : new UpdateAccountTransactionRequest
        {
            TransactionDate = model.Date,
            Note = model.Note,
            Amount = model.Amount,
            Details = details,
        };
    }

    private CreateFundTransactionRequest? BuildFundCreateRequest(
        AccountingPeriod accountingPeriod,
        CreateFundTransactionModel model,
        Dictionary<string, string[]> errors)
    {
        FundTransactionSource? source = GetFundSource(model.Source, nameof(CreateFundTransactionModel.Source), errors);
        IReadOnlyCollection<FundTransactionDestination>? destinations = source == null ? null : GetAll(model.Destinations, nameof(CreateFundTransactionModel.Destinations), errors, GetFundDestination);
        return source == null || destinations == null ? null : new CreateFundTransactionRequest
        {
            AccountingPeriodId = accountingPeriod.Id,
            TransactionDate = model.Date,
            Note = model.Note,
            Amount = model.Amount,
            Source = source,
            Destinations = destinations,
        };
    }

    private UpdateFundTransactionRequest? BuildFundUpdateRequest(UpdateFundTransactionModel model, Dictionary<string, string[]> errors)
    {
        FundTransactionSource? source = GetFundSource(model.Source, nameof(UpdateFundTransactionModel.Source), errors);
        IReadOnlyCollection<FundTransactionDestination>? destinations = source == null ? null : GetAll(model.Destinations, nameof(UpdateFundTransactionModel.Destinations), errors, GetFundDestination);
        return source == null || destinations == null ? null : new UpdateFundTransactionRequest
        {
            TransactionDate = model.Date,
            Note = model.Note,
            Amount = model.Amount,
            Source = source,
            Destinations = destinations,
        };
    }

    private CreateBalanceAdjustmentRequest? BuildBalanceAdjustmentCreateRequest(
        AccountingPeriod accountingPeriod,
        CreateBalanceAdjustmentModel model,
        Dictionary<string, string[]> errors)
    {
        Account? account = TryGetAccount(model.AccountId, nameof(CreateBalanceAdjustmentModel.AccountId), errors);
        return account == null ? null : new CreateBalanceAdjustmentRequest
        {
            AccountingPeriodId = accountingPeriod.Id,
            TransactionDate = model.Date,
            Note = model.Note,
            Amount = model.Amount,
            Account = account,
        };
    }

    private UpdateBalanceAdjustmentRequest? BuildBalanceAdjustmentUpdateRequest(UpdateBalanceAdjustmentModel model, Dictionary<string, string[]> errors)
    {
        Account? account = TryGetAccount(model.AccountId, nameof(UpdateBalanceAdjustmentModel.AccountId), errors);
        return account == null ? null : new UpdateBalanceAdjustmentRequest
        {
            TransactionDate = model.Date,
            Note = model.Note,
            Amount = model.Amount,
            Account = account,
        };
    }

    /// <summary>
    /// Converts each model in a collection, stopping at the first one that fails.
    /// </summary>
    private static List<TResult>? GetAll<TModel, TResult>(
        IReadOnlyCollection<TModel> models,
        string errorKeyPrefix,
        Dictionary<string, string[]> errors,
        Func<TModel, string, Dictionary<string, string[]>, TResult?> convert)
        where TResult : class
    {
        List<TResult> results = [];
        foreach ((int index, TModel model) in models.Index())
        {
            TResult? result = convert(model, $"{errorKeyPrefix}[{index}]", errors);
            if (result == null)
            {
                return null;
            }
            results.Add(result);
        }
        return results;
    }

    private Account? TryGetAccount(Guid accountId, string errorKey, Dictionary<string, string[]> errors)
    {
        if (accountRepository.TryGetById(accountId, out Account? account))
        {
            return account;
        }
        errors.Add(errorKey, [$"Account with ID {accountId} was not found."]);
        return null;
    }

    private Fund? TryGetFund(Guid fundId, string errorKey, Dictionary<string, string[]> errors)
    {
        if (fundRepository.TryGetById(fundId, out Fund? fund))
        {
            return fund;
        }
        errors.Add(errorKey, [$"Fund with ID {fundId} was not found."]);
        return null;
    }

    /// <summary>
    /// Resolves an optional account, returning false only when an account ID was provided but not found.
    /// </summary>
    private bool TryGetOptionalAccount(Guid? accountId, string errorKey, Dictionary<string, string[]> errors, out Account? account)
    {
        account = accountId == null ? null : TryGetAccount(accountId.Value, errorKey, errors);
        return accountId == null || account != null;
    }

    /// <summary>
    /// Resolves an optional location, returning false only when a location was provided but could not be resolved.
    /// </summary>
    private bool TryGetOptionalLocation(LocationInputModel? model, string errorKey, Dictionary<string, string[]> errors, out Location? location)
    {
        location = GetLocation(model, errorKey, errors);
        return model == null || location != null;
    }

    private FundAmount? GetFundAmount(CreateFundAmountModel model, string errorKey, Dictionary<string, string[]> errors)
    {
        Fund? fund = TryGetFund(model.FundId, errorKey, errors);
        return fund == null ? null : new FundAmount
        {
            FundId = fund.Id,
            Amount = model.Amount,
        };
    }

    private AccountTransactionDetails? GetAccountTransactionDetails(
        CreateAccountTransactionDetailsModel model,
        string errorKeyPrefix,
        Dictionary<string, string[]> errors)
    {
        string sourceErrorKey = $"{errorKeyPrefix}.{nameof(CreateAccountTransactionDetailsModel.Source)}";
        if (!TryGetOptionalAccount(model.Source.AccountId, $"{sourceErrorKey}.AccountId", errors, out Account? account) ||
            !TryGetOptionalLocation(model.Source.Location, $"{sourceErrorKey}.Location", errors, out Location? location))
        {
            return null;
        }
        List<AccountTransactionDestination>? destinations = GetAll(
            model.Destinations,
            $"{errorKeyPrefix}.{nameof(CreateAccountTransactionDetailsModel.Destinations)}",
            errors,
            GetAccountTransactionDestination);
        return destinations == null ? null : new AccountTransactionDetails
        {
            Source = new AccountTransactionSource(account, location),
            Destinations = destinations,
            IncomingMoney = model.IncomingMoney switch
            {
                IncomingMoneyModel.Income => IncomingMoney.Income,
                IncomingMoneyModel.Refund => IncomingMoney.Refund,
                null => null,
                _ => throw new InvalidOperationException($"Unrecognized incoming money: {model.IncomingMoney}"),
            },
            IncomeLines = model.IncomeLines.Select(line => new IncomeLine(line.Description, line.Amount)).ToList(),
            IncomeDeductions = model.IncomeDeductions.Select(deduction => new IncomeDeduction(deduction.Description, deduction.Amount)).ToList(),
            ExpectedIncomeSourceId = model.ExpectedIncomeSourceId,
        };
    }

    private AccountTransactionDestination? GetAccountTransactionDestination(
        CreateAccountTransactionDestinationModel model,
        string errorKeyPrefix,
        Dictionary<string, string[]> errors)
    {
        if (!TryGetOptionalAccount(model.AccountId, $"{errorKeyPrefix}.AccountId", errors, out Account? account) ||
            !TryGetOptionalLocation(model.Location, $"{errorKeyPrefix}.Location", errors, out Location? location))
        {
            return null;
        }
        List<FundAmount>? fundAssignments = GetAll(model.FundAssignments, $"{errorKeyPrefix}.FundAssignments", errors, GetFundAmount);
        return fundAssignments == null ? null : new AccountTransactionDestination(account, location, model.Amount, fundAssignments);
    }

    private FundTransactionSource? GetFundSource(
        CreateFundTransactionSourceModel model,
        string errorKeyPrefix,
        Dictionary<string, string[]> errors)
    {
        Fund? fund = TryGetFund(model.FundId, $"{errorKeyPrefix}.{nameof(CreateFundTransactionSourceModel.FundId)}", errors);
        return fund == null ? null : new FundTransactionSource(fund);
    }

    private FundTransactionDestination? GetFundDestination(
        CreateFundTransactionDestinationModel model,
        string errorKeyPrefix,
        Dictionary<string, string[]> errors)
    {
        Fund? fund = TryGetFund(model.FundId, $"{errorKeyPrefix}.FundId", errors);
        return fund == null ? null : new FundTransactionDestination(fund, model.Amount);
    }

    private Location? GetLocation(
        LocationInputModel? model,
        string errorKey,
        Dictionary<string, string[]> errors)
    {
        if (model == null)
        {
            return null;
        }
        bool hasLocationId = model.LocationId != null;
        bool hasNewLocationName = !string.IsNullOrWhiteSpace(model.NewLocationName);
        if (hasLocationId == hasNewLocationName)
        {
            errors.Add(errorKey, ["Select an existing Location or explicitly add a new Location"]);
            return null;
        }
        if (model.LocationId != null)
        {
            if (locationRepository.TryGetById(model.LocationId.Value, out Location? existingLocation))
            {
                return existingLocation;
            }
            errors.Add($"{errorKey}.LocationId", [$"Location with ID {model.LocationId.Value} was not found."]);
            return null;
        }
        string normalizedName = LocationService.NormalizeName(model.NewLocationName!);
        if (locationRepository.TryGetByNormalizedName(normalizedName, out Location? matchingLocation))
        {
            return matchingLocation;
        }
        if (locationService.TryCreate(
            new CreateLocationRequest { Name = model.NewLocationName! },
            out Location? newLocation,
            out IEnumerable<Domain.Validation.ValidationError> validationErrors))
        {
            return newLocation;
        }
        errors.Add(errorKey, validationErrors.Select(error => error.Message).ToArray());
        return null;
    }
}
