using System.Diagnostics.CodeAnalysis;
using Domain.AccountingPeriods;
using Domain.Accounts;
using Domain.FundGoals;
using Domain.Funds;
using Domain.Locations;
using Domain.RecurringCharges;
using Domain.Validation;

namespace Domain.Transactions.Accounts;

/// <summary>
/// Service for managing Account Transactions
/// </summary>
public class AccountTransactionService(
    AccountBalanceService accountBalanceService,
    PendingAccountBalanceService pendingAccountBalanceService,
    AccountingPeriodBalanceService accountingPeriodBalanceService,
    FundBalanceService fundBalanceService,
    PendingFundBalanceService pendingFundBalanceService,
    FundGoalTotalsHistoryService fundGoalTotalsHistoryService,
    IAccountingPeriodRepository accountingPeriodRepository,
    IFundRepository fundRepository,
    IRecurringChargeRepository recurringChargeRepository,
    ITransactionRepository transactionRepository) :
    TransactionService(
        accountBalanceService,
        pendingAccountBalanceService,
        accountingPeriodBalanceService,
        fundBalanceService,
        pendingFundBalanceService,
        fundGoalTotalsHistoryService,
        accountingPeriodRepository,
        transactionRepository)
{
    private static readonly ValidationErrorPath AmountPath = new(nameof(CreateTransactionRequest.Amount));
    private static readonly ValidationErrorPath DetailsPath = new(nameof(CreateAccountTransactionRequest.Details));
    private static readonly ValidationErrorPath SourcePath = DetailsPath.Append(nameof(AccountTransactionDetails.Source));
    private static readonly ValidationErrorPath SourceAccountPath = SourcePath.Append(nameof(AccountTransactionSource.Account));

    /// <summary>
    /// Attempts to create a new Account Transaction
    /// </summary>
    public bool TryCreate(
        CreateAccountTransactionRequest request,
        [NotNullWhen(true)] out AccountTransaction? transaction,
        out IEnumerable<ValidationError> exceptions)
    {
        transaction = null;
        AccountTransactionDetails details = request.Details;
        _ = ValidateCreate(
            request,
            details.Source.Account,
            SourceAccountPath,
            details.Destinations.Select(destination => destination.Account).ToList(),
            index => GetDestinationPath(index).Append(nameof(AccountTransactionDestination.Account)),
            [],
            _ => ValidationErrorPath.Empty,
            GetFunds(details),
            GetFundAssignmentPath,
            out exceptions);
        TransactionType? type = details.GetTransactionType();
        exceptions = exceptions.Concat(ValidateDetails(details, type, request.Amount, request.AccountingPeriodId, null)).Concat(ValidateRecurringCharge(details, type, null)).ToList();
        if (exceptions.Any() || type == null)
        {
            return false;
        }
        transaction = new AccountTransaction(request, type.Value, TransactionRepository.GetNextSequenceForDate(request.TransactionDate));
        AddTransaction(transaction);
        FollowPaidAmount(transaction, details.RecurringCharge, null);
        return true;
    }

    /// <summary>
    /// Attempts to update an existing Account Transaction, which can change its type
    /// </summary>
    public bool TryUpdate(
        AccountTransaction transaction,
        UpdateAccountTransactionRequest request,
        out IEnumerable<ValidationError> exceptions)
    {
        AccountTransactionDetails details = request.Details;
        _ = ValidateUpdate(
            transaction,
            request,
            details.Source.Account,
            SourceAccountPath,
            details.Destinations.Select(destination => destination.Account).ToList(),
            index => GetDestinationPath(index).Append(nameof(AccountTransactionDestination.Account)),
            [],
            _ => ValidationErrorPath.Empty,
            GetFunds(details),
            GetFundAssignmentPath,
            out exceptions);
        if (transaction.GetAllAffectedAccountIds().Any(accountId => transaction.GetPostedDateForAccount(accountId) != null))
        {
            exceptions = exceptions.Append(new ValidationError(ValidationErrorPath.Empty, "Transaction has already been posted and cannot be updated"));
        }
        TransactionType? type = details.GetTransactionType();
        exceptions = exceptions
            .Concat(ValidateDetails(details, type, request.Amount, transaction.AccountingPeriodId, transaction.ExpectedIncomeSourceId))
            .Concat(ValidateRecurringCharge(details, type, transaction))
            .ToList();
        if (exceptions.Any() || type == null)
        {
            return false;
        }
        IReadOnlyList<decimal>? previousAmounts = details.RecurringCharge != null && transaction.RecurringChargeId == details.RecurringCharge.Id
            ? transaction.GetAmountsPaidTo(details.RecurringCharge.Destinations)
            : null;
        UpdateTransaction(transaction, request, () => transaction.UpdateDetails(details, type.Value));
        FollowPaidAmount(transaction, details.RecurringCharge, previousAmounts);
        return true;
    }

    private static ValidationErrorPath GetDestinationPath(int index) =>
        DetailsPath.AppendWithIndex(nameof(AccountTransactionDetails.Destinations), index);

    private static ValidationErrorPath GetFundAssignmentPath(int index, int fundIndex) =>
        GetDestinationPath(index).AppendWithIndex(nameof(AccountTransactionDestination.FundAssignments), fundIndex);

    /// <summary>
    /// Expects the amounts of a Recurring Charge's latest payment from now on, unless they are different every time or this
    /// payment's amounts were already taken into account
    /// </summary>
    private void FollowPaidAmount(AccountTransaction transaction, RecurringCharge? recurringCharge, IReadOnlyList<decimal>? previousAmounts)
    {
        if (recurringCharge?.Amount == null ||
            transaction.GetAmountsPaidTo(recurringCharge.Destinations) is not IReadOnlyList<decimal> amounts ||
            (previousAmounts != null && amounts.SequenceEqual(previousAmounts)) ||
            recurringChargeRepository.GetPaidDates(recurringCharge.Id, transaction.Id).Any(date => date > transaction.RecurringChargeDate))
        {
            return;
        }
        foreach ((RecurringChargeDestination destination, decimal amount) in recurringCharge.Destinations.Zip(amounts))
        {
            destination.Amount = amount;
        }
    }

    private IReadOnlyCollection<ValidationError> ValidateRecurringCharge(
        AccountTransactionDetails details,
        TransactionType? type,
        AccountTransaction? transaction)
    {
        ValidationErrorPath path = DetailsPath.Append(nameof(AccountTransactionDetails.RecurringCharge));
        if (details.RecurringCharge is not RecurringCharge recurringCharge)
        {
            return [];
        }
        if (details.RecurringChargeDate is not DateOnly date)
        {
            return [new ValidationError(path, "The date that the recurring charge was due is required")];
        }
        bool isSaved = transaction?.RecurringChargeId == recurringCharge.Id && transaction.RecurringChargeDate == date;
        var partyIds = details.Destinations.Select(destination => destination.PartyId).ToHashSet();
        // A saved transaction keeps its link when the charge has gone elsewhere since, as long as the transaction hasn't
        if (type != TransactionType.Spending ||
            (!recurringCharge.Destinations.All(destination => partyIds.Contains(destination.PartyId)) &&
                !(isSaved && partyIds.SetEquals(transaction!.Destinations.Select(destination => destination.PartyId)))))
        {
            return [new ValidationError(path, "Only spending at each of the recurring charge's accounts and locations can pay it")];
        }
        // It also keeps its link to a date that isn't on the schedule anymore
        return isSaved
            ? []
            : RecurringChargeService.ValidateOutstanding(
                recurringCharge,
                date,
                recurringChargeRepository.GetPaidDates(recurringCharge.Id, transaction?.Id),
                path);
    }

    private List<IReadOnlyCollection<Fund>> GetFunds(AccountTransactionDetails details) => details.Destinations
        .Select(destination => (IReadOnlyCollection<Fund>)destination.FundAssignments
            .Select(assignment => fundRepository.GetById(assignment.FundId))
            .ToList())
        .ToList();

    private List<ValidationError> ValidateDetails(
        AccountTransactionDetails details,
        TransactionType? type,
        decimal amount,
        Guid accountingPeriodId,
        Guid? currentExpectedIncomeSourceId)
    {
        List<ValidationError> errors = ValidateParties(details);
        if (errors.Count == 0)
        {
            errors.AddRange(ValidateType(details, type));
        }
        errors.AddRange(ValidateAmounts(details, amount));
        foreach ((int index, AccountTransactionDestination destination) in details.Destinations.Index())
        {
            errors.AddRange(ValidateFunds(destination, index, type));
        }
        if (type == TransactionType.Income)
        {
            errors.AddRange(ValidateIncome(details, amount, accountingPeriodId, currentExpectedIncomeSourceId));
        }
        else if (details.IncomeLines.Count > 0 || details.IncomeDeductions.Count > 0 || details.ExpectedIncomeSourceId != null)
        {
            errors.Add(new ValidationError(DetailsPath, "Income details can only be provided for income"));
        }
        return errors;
    }

    private static List<ValidationError> ValidateParties(AccountTransactionDetails details)
    {
        List<ValidationError> errors = [];
        if (CountParties(details.Source.Account, details.Source.Location, details.Source.BuiltInParty) != 1)
        {
            errors.Add(new ValidationError(SourcePath, "Money must come from exactly one account, location, or built-in choice"));
        }
        if (details.Source.BuiltInParty == BuiltInParty.Fees)
        {
            errors.Add(new ValidationError(SourcePath, "Money cannot come from fees"));
        }
        if (details.Source.BuiltInParty == BuiltInParty.InterestOrDividends
            && details.Destinations.Any(destination => destination.Account?.Type is AccountType.Debt or AccountType.CreditCard))
        {
            errors.Add(new ValidationError(SourcePath, "Interest or dividends cannot go to a debt or credit card account"));
        }
        if (details.Destinations.Count == 0)
        {
            errors.Add(new ValidationError(GetDestinationPath(0), "Money must go to at least one account or location"));
        }
        foreach ((int index, AccountTransactionDestination destination) in details.Destinations.Index())
        {
            ValidationErrorPath path = GetDestinationPath(index);
            ValidationErrorPath accountPath = path.Append(nameof(AccountTransactionDestination.Account));
            ValidationErrorPath locationPath = path.Append(nameof(AccountTransactionDestination.Location));
            if (CountParties(destination.Account, destination.Location, destination.BuiltInParty) != 1)
            {
                errors.Add(new ValidationError(path, "Money must go to exactly one account, location, or built-in choice"));
            }
            if (destination.BuiltInParty is not (null or BuiltInParty.Fees))
            {
                errors.Add(new ValidationError(path, "Money can only go to fees, an account, or a location"));
            }
            if (destination.Account != null && destination.Account.Id == details.Source.Account?.Id)
            {
                errors.Add(new ValidationError(accountPath, "Source and destination accounts cannot be the same"));
            }
            if (destination.Account == null && details.Source.Account == null)
            {
                errors.Add(new ValidationError(
                    destination.Location == null ? path : locationPath,
                    "Money must come from or go to one of your accounts"));
            }
            IEnumerable<AccountTransactionDestination> others = details.Destinations.Where((_, otherIndex) => otherIndex != index).ToList();
            if (destination.Account != null && others.Any(other => other.Account?.Id == destination.Account.Id))
            {
                errors.Add(new ValidationError(accountPath, "Duplicate destination accounts are not allowed"));
            }
            if (destination.Location != null && others.Any(other => other.Location?.Id == destination.Location.Id))
            {
                errors.Add(new ValidationError(locationPath, "Duplicate destination locations are not allowed"));
            }
            if (destination.BuiltInParty != null && others.Any(other => other.BuiltInParty == destination.BuiltInParty))
            {
                errors.Add(new ValidationError(path, "Fees can only be entered once"));
            }
        }
        return errors;
    }

    private static int CountParties(Account? account, Location? location, BuiltInParty? builtInParty) =>
        new object?[] { account, location, builtInParty }.Count(party => party != null);

    private static List<ValidationError> ValidateType(AccountTransactionDetails details, TransactionType? type)
    {
        ValidationErrorPath incomingMoneyPath = DetailsPath.Append(nameof(AccountTransactionDetails.IncomingMoney));
        ValidationErrorPath destinationsPath = DetailsPath.Append(nameof(AccountTransactionDetails.Destinations));
        if (details.Source.BuiltInParty != null && details.IncomingMoney == IncomingMoney.Refund)
        {
            return [new ValidationError(incomingMoneyPath, "Interest, dividends, cash back, and gifts cannot be refunds")];
        }
        bool isFromTracked = details.Source.Account?.Type.IsTracked() == true;
        if (type == null)
        {
            return isFromTracked
                ? [new ValidationError(destinationsPath, "Money cannot go to tracked accounts and to other places in the same transaction")]
                : [new ValidationError(incomingMoneyPath, "Money coming into a tracked account must be either income or a refund")];
        }
        if (type is TransactionType.Income or TransactionType.Refund)
        {
            return type == TransactionType.Refund && details.Destinations.Any(destination => destination.Account?.Type.IsTracked() != true)
                ? [new ValidationError(destinationsPath, "Refunds can only go to tracked accounts")]
                : details.Destinations.Any(destination => destination.Account == null)
                    ? [new ValidationError(destinationsPath, "Income can only go to accounts")]
                    : [];
        }
        return details.IncomingMoney == null
            ? []
            : [new ValidationError(incomingMoneyPath, "Only money coming into a tracked account can be income or a refund")];
    }

    private static List<ValidationError> ValidateAmounts(AccountTransactionDetails details, decimal amount)
    {
        List<ValidationError> errors = [];
        foreach ((int index, AccountTransactionDestination destination) in details.Destinations.Index())
        {
            if (destination.Amount <= 0)
            {
                errors.Add(new ValidationError(
                    GetDestinationPath(index).Append(nameof(AccountTransactionDestination.Amount)),
                    "Destination amounts must be positive"));
            }
        }
        if (Math.Round(details.Destinations.Sum(destination => destination.Amount), 2) != Math.Round(amount, 2))
        {
            errors.Add(new ValidationError(AmountPath, "Destination amounts must equal the transaction amount"));
        }
        return errors;
    }

    private IEnumerable<ValidationError> ValidateFunds(AccountTransactionDestination destination, int index, TransactionType? type)
    {
        ValidationErrorPath amountPath = GetDestinationPath(index).Append(nameof(AccountTransactionDestination.Amount));
        IReadOnlyList<FundAmount> assignments = destination.FundAssignments;
        bool usesFunds = type is TransactionType.Spending or TransactionType.Refund
            || (type == TransactionType.Income && destination.Account?.Type.IsTracked() == true);
        // An unknown type is already an error, and says nothing about which funds are needed
        if (type != null && !usesFunds)
        {
            return assignments.Count == 0
                ? []
                : [new ValidationError(
                    GetDestinationPath(index).Append(nameof(AccountTransactionDestination.FundAssignments)),
                    "Fund assignments can only be provided for spending, refunds, and income into tracked accounts")];
        }
        _ = ValidateFundAssignments(
            destination.Amount,
            amountPath,
            assignments,
            fundIndex => GetFundAssignmentPath(index, fundIndex),
            out IEnumerable<ValidationError> errors);
        if (type is not (TransactionType.Spending or TransactionType.Refund))
        {
            return errors;
        }
        errors = errors.Concat(assignments.Index()
            .Where(pair => pair.Item.FundId == Fund.UnassignedFundId)
            .Select(pair => new ValidationError(
                GetFundAssignmentPath(index, pair.Index).Append(nameof(FundAmount.FundId)),
                type == TransactionType.Spending
                    ? "Cannot spend money from the unassigned fund"
                    : "Cannot refund money to the unassigned fund")));
        return assignments.Sum(assignment => assignment.Amount) == destination.Amount
            ? errors
            : errors.Append(new ValidationError(amountPath, "Total amount assigned to funds must equal the destination amount"));
    }

    private List<ValidationError> ValidateIncome(
        AccountTransactionDetails details,
        decimal amount,
        Guid accountingPeriodId,
        Guid? currentExpectedIncomeSourceId)
    {
        List<ValidationError> errors = [];
        foreach ((int index, IncomeLine line) in details.IncomeLines.Index())
        {
            if (line.Amount <= 0)
            {
                errors.Add(new ValidationError(DetailsPath.AppendWithIndex(nameof(AccountTransactionDetails.IncomeLines), index), "Income line amounts must be positive"));
            }
        }
        foreach ((int index, IncomeDeduction deduction) in details.IncomeDeductions.Index())
        {
            if (deduction.Amount <= 0)
            {
                errors.Add(new ValidationError(DetailsPath.AppendWithIndex(nameof(AccountTransactionDetails.IncomeDeductions), index), "Income deduction amounts must be positive"));
            }
        }
        decimal netAmount = details.IncomeLines.Sum(line => line.Amount) - details.IncomeDeductions.Sum(deduction => deduction.Amount);
        bool hasBreakdown = details.IncomeLines.Count > 0 || details.IncomeDeductions.Count > 0;
        if (hasBreakdown && Math.Round(netAmount, 2) != Math.Round(amount, 2))
        {
            errors.Add(new ValidationError(AmountPath, "Income lines minus deductions must equal the transaction amount"));
        }
        // A saved transaction keeps its link to a source that was deleted after it was entered
        if (details.ExpectedIncomeSourceId is Guid id
            && id != currentExpectedIncomeSourceId
            && AccountingPeriodRepository.GetById(accountingPeriodId).ExpectedIncomeSources.All(source => source.Id != id))
        {
            errors.Add(new ValidationError(
                DetailsPath.Append(nameof(AccountTransactionDetails.ExpectedIncomeSourceId)),
                "The Expected Income Source must belong to the transaction's Accounting Period"));
        }
        return errors;
    }
}
