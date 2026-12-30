using Domain.AccountingPeriods;
using Domain.Accounts;
using Domain.FundGoals;
using Domain.Funds;
using Domain.Locations;
using Domain.RecurringCharges;

namespace Domain.Transactions.Accounts;

/// <summary>
/// Entity class representing money moving from one account or location to others.
/// </summary>
/// <remarks>
/// Its <see cref="Transaction.Type"/> follows from the accounts on each side, plus whether incoming money is income or
/// a refund. It is stored so it can be queried, and stays correct because an account's type never changes.
/// </remarks>
public class AccountTransaction : Transaction
{
    private readonly List<AccountTransactionDestination> _destinations = [];
    private readonly List<IncomeLine> _incomeLines = [];
    private readonly List<IncomeDeduction> _incomeDeductions = [];

    /// <summary>
    /// Where the money comes from
    /// </summary>
    public AccountTransactionSource Source { get; private set; }

    /// <summary>
    /// Where the money goes
    /// </summary>
    public IReadOnlyCollection<AccountTransactionDestination> Destinations => _destinations;

    /// <summary>
    /// Optional breakdown of income before deductions
    /// </summary>
    public IReadOnlyCollection<IncomeLine> IncomeLines => _incomeLines;

    /// <summary>
    /// Amounts taken out of the income lines
    /// </summary>
    public IReadOnlyCollection<IncomeDeduction> IncomeDeductions => _incomeDeductions;

    /// <summary>
    /// ID of the Expected Income Source this income was planned as, or null when it is unplanned or not income
    /// </summary>
    public ExpectedIncomeSourceId? ExpectedIncomeSourceId { get; private set; }

    /// <summary>
    /// ID of the Recurring Charge that this spending pays, or null when it doesn't pay any
    /// </summary>
    public RecurringChargeId? RecurringChargeId { get; private set; }

    /// <summary>
    /// Date that the Recurring Charge being paid was due, which can be different from when it was paid
    /// </summary>
    public DateOnly? RecurringChargeDate { get; private set; }

    /// <inheritdoc/>
    public override IEnumerable<AccountId> GetAllAffectedAccountIds()
    {
        if (Source.Account != null)
        {
            yield return Source.Account.Id;
        }
        foreach (AccountTransactionDestination destination in _destinations)
        {
            if (destination.Account != null)
            {
                yield return destination.Account.Id;
            }
        }
    }

    /// <inheritdoc/>
    public override IEnumerable<LocationId> GetAllAffectedLocationIds() => _destinations
        .Select(destination => destination.Location?.Id)
        .Prepend(Source.Location?.Id)
        .OfType<LocationId>()
        .Distinct();

    /// <inheritdoc/>
    public override DateOnly? GetPostedDateForAccount(AccountId accountId) => accountId == Source.Account?.Id
        ? Source.PostedDate
        : FindDestination(accountId)?.PostedDate;

    /// <summary>
    /// Gets the date a destination's fund assignments took effect, or null while they are pending. They post with the
    /// destination's own account, or with the source account when the money goes to a location.
    /// </summary>
    public DateOnly? GetFundPostedDate(AccountTransactionDestination destination) =>
        destination.Account == null ? Source.PostedDate : destination.PostedDate;

    /// <inheritdoc/>
    public override IEnumerable<FundId> GetAllAffectedFundIds(AccountId? accountId) => GetFundAssignments(accountId)
        .Select(assignment => assignment.FundId)
        .Distinct();

    /// <inheritdoc/>
    public override decimal GetExpectedContribution(FundId fundId) =>
        ExpectedIncomeSourceId == null ? 0 : GetFundAmount(null, fundId);

    /// <summary>
    /// Gets the amount spent at each of a Recurring Charge's destinations, or null when this isn't spending at all of them
    /// </summary>
    public IReadOnlyList<decimal>? GetAmountsPaidTo(IReadOnlyList<RecurringChargeDestination> destinations)
    {
        var amounts = destinations
            .Select(destination => _destinations.Find(candidate => candidate.PartyId == destination.PartyId)?.Amount)
            .OfType<decimal>()
            .ToList();
        return Type == TransactionType.Spending && amounts.Count == destinations.Count ? amounts : null;
    }

    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    internal AccountTransaction(CreateAccountTransactionRequest request, TransactionType type, int sequence)
        : base(request, sequence, type)
    {
        Source = null!;
        UpdateDetails(request.Details, type);
    }

    /// <summary>
    /// Replaces the details of this Account Transaction
    /// </summary>
    internal void UpdateDetails(AccountTransactionDetails details, TransactionType type)
    {
        Type = type;
        Source = details.Source;
        ReplaceAll(_destinations, details.Destinations);
        ReplaceAll(_incomeLines, details.IncomeLines);
        ReplaceAll(_incomeDeductions, details.IncomeDeductions);
        ExpectedIncomeSourceId = details.ExpectedIncomeSourceId is Guid id ? new ExpectedIncomeSourceId(id) : null;
        RecurringChargeId = details.RecurringCharge?.Id;
        RecurringChargeDate = details.RecurringCharge == null ? null : details.RecurringChargeDate;
        if (type != TransactionType.Income)
        {
            return;
        }
        foreach (AccountTransactionDestination destination in _destinations.Where(destination => destination.Account?.Type.IsTracked() == true))
        {
            destination.AssignRemainder();
        }
    }

    /// <summary>
    /// Records that this spending paid a Recurring Charge
    /// </summary>
    internal void LinkToRecurringCharge(RecurringChargeId recurringChargeId, DateOnly date) =>
        (RecurringChargeId, RecurringChargeDate) = (recurringChargeId, date);

    /// <summary>
    /// Forgets which Recurring Charge this spending paid
    /// </summary>
    internal void UnlinkFromRecurringCharge() => (RecurringChargeId, RecurringChargeDate) = (null, null);

    /// <inheritdoc/>
    internal override void SetPostedDate(AccountId accountId, DateOnly? postedDate)
    {
        if (accountId == Source.Account?.Id)
        {
            Source.PostedDate = postedDate;
            return;
        }
        AccountTransactionDestination? destination = FindDestination(accountId);
        _ = destination?.PostedDate = postedDate;
    }

    /// <inheritdoc/>
    internal override void ClearPostedDates()
    {
        Source.PostedDate = null;
        foreach (AccountTransactionDestination destination in _destinations)
        {
            destination.PostedDate = null;
        }
    }

    /// <summary>
    /// Constructs a new default instance of this class
    /// </summary>
    protected AccountTransaction()
        : base()
    {
        Source = null!;
    }

    /// <inheritdoc/>
    protected override AccountBalance PostToAccountBalance(AccountBalance existingAccountBalance, bool reverse)
    {
        AccountId accountId = existingAccountBalance.Account.Id;
        AccountTransactionDestination? destination = FindDestination(accountId);
        if (destination != null)
        {
            return existingAccountBalance.Credit(reverse ? -destination.Amount : destination.Amount);
        }
        return accountId == Source.Account?.Id
            ? existingAccountBalance.Debit(reverse ? -Amount : Amount)
            : existingAccountBalance;
    }

    /// <inheritdoc/>
    protected override FundBalance AddToFundBalance(FundBalance existingFundBalance, bool reverse) => existingFundBalance;

    /// <inheritdoc/>
    protected override FundBalance PostToFundBalance(FundBalance existingFundBalance, AccountId accountId, bool reverse)
    {
        decimal amount = GetFundAmount(accountId, existingFundBalance.Fund.Id);
        if (amount == 0)
        {
            return existingFundBalance;
        }
        decimal signedAmount = reverse ? -amount : amount;
        return Type == TransactionType.Spending
            ? existingFundBalance.Debit(signedAmount)
            : existingFundBalance.Credit(signedAmount);
    }

    /// <inheritdoc/>
    protected override FundGoalTotals AddToFundGoalTotals(FundGoalTotals existingTotals, bool reverse) => existingTotals;

    /// <inheritdoc/>
    protected override FundGoalTotals PostToFundGoalTotals(FundGoalTotals existingTotals, AccountId accountId, bool reverse)
    {
        decimal amount = GetFundAmount(accountId, existingTotals.FundId);
        if (amount == 0)
        {
            return existingTotals;
        }
        decimal signedAmount = reverse ? -amount : amount;
        return Type switch
        {
            TransactionType.Spending => existingTotals.Spend(signedAmount),
            // A refund undoes spending, so it never counts as a contribution
            TransactionType.Refund => existingTotals.Spend(-signedAmount),
            TransactionType.Income => existingTotals.Assign(signedAmount, ExpectedIncomeSourceId == null ? 0 : signedAmount),
            TransactionType.Transfer or TransactionType.Fund or TransactionType.BalanceAdjustment => existingTotals,
            _ => throw new InvalidOperationException($"Unrecognized transaction type: {Type}"),
        };
    }

    /// <inheritdoc/>
    internal override void ReplaceLocation(Location source, Location target)
    {
        if (Source.Location == source)
        {
            Source = new AccountTransactionSource(null, null, target);
        }
        var destinations = _destinations
            .Select(destination => destination.Location == source
                ? new AccountTransactionDestination(null, null, target, destination.Amount, destination.FundAssignments)
                : destination)
            .ToList();
        var targetDestinations = destinations.Where(destination => destination.Location == target).ToList();
        if (targetDestinations.Count > 1)
        {
            _ = destinations.RemoveAll(destination => destination.Location == target);
            destinations.Add(new AccountTransactionDestination(
                null,
                null,
                target,
                targetDestinations.Sum(destination => destination.Amount),
                targetDestinations.SelectMany(destination => destination.FundAssignments)
                    .GroupBy(assignment => assignment.FundId)
                    .Select(group => new FundAmount { FundId = group.Key, Amount = group.Sum(assignment => assignment.Amount) })));
        }
        ReplaceAll(_destinations, destinations);
    }

    private AccountTransactionDestination? FindDestination(AccountId accountId) =>
        _destinations.FirstOrDefault(destination => destination.Account?.Id == accountId);

    /// <summary>
    /// Gets the fund assignments that post with the provided account, or all of them when it is null
    /// </summary>
    private IEnumerable<FundAmount> GetFundAssignments(AccountId? accountId) => _destinations
        .Where(destination => accountId == null || (destination.Account?.Id ?? Source.Account?.Id) == accountId)
        .SelectMany(destination => destination.FundAssignments);

    private decimal GetFundAmount(AccountId? accountId, FundId fundId) => GetFundAssignments(accountId)
        .Where(assignment => assignment.FundId == fundId)
        .Sum(assignment => assignment.Amount);

    private static void ReplaceAll<T>(List<T> items, IReadOnlyCollection<T> newItems)
    {
        items.Clear();
        items.AddRange(newItems);
    }
}
