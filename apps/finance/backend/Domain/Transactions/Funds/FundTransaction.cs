using Domain.Accounts;
using Domain.FundGoals;
using Domain.Funds;
using Domain.Locations;

namespace Domain.Transactions.Funds;

/// <summary>
/// Entity class representing a fund transaction.
/// </summary>
public class FundTransaction : Transaction
{
    private readonly List<FundTransactionDestination> _destinations = [];

    /// <summary>
    /// Source for this Fund Transaction
    /// </summary>
    public FundTransactionSource Source { get; private set; }

    /// <summary>
    /// Destinations for this Fund Transaction
    /// </summary>
    public IReadOnlyCollection<FundTransactionDestination> Destinations => _destinations;

    /// <inheritdoc/>
    public override IEnumerable<AccountId> GetAllAffectedAccountIds() => [];

    /// <inheritdoc/>
    public override IEnumerable<LocationId> GetAllAffectedLocationIds() => [];

    /// <inheritdoc/>
    public override DateOnly? GetPostedDateForAccount(AccountId accountId) => null;

    /// <inheritdoc/>
    internal override void SetPostedDate(AccountId accountId, DateOnly? postedDate) =>
        throw new InvalidOperationException("Fund transactions cannot be posted to an account.");

    /// <inheritdoc/>
    internal override void ClearPostedDates()
    {
    }

    /// <inheritdoc/>
    public override IEnumerable<FundId> GetAllAffectedFundIds(AccountId? accountId)
    {
        if (accountId != null)
        {
            return [];
        }
        return [Source.Fund.Id, .. Destinations.Select(destination => destination.Fund.Id)];
    }

    /// <inheritdoc/>
    public override decimal GetExpectedContribution(FundId fundId) =>
        AddToFundGoalTotals(new FundGoalTotals(fundId, 0, 0), reverse: false).AmountAssignedToExpectedContribution;

    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    internal FundTransaction(CreateFundTransactionRequest request, int sequence)
        : base(request, sequence, TransactionType.Fund)
    {
        Source = request.Source;
        UpdateFundDestinations(request.Destinations);
    }

    /// <summary>
    /// Updates the fund transaction source for this fund transaction.
    /// </summary>
    internal void UpdateFundSource(FundTransactionSource source) => Source = source;

    /// <summary>
    /// Updates the fund transaction destinations for this fund transaction.
    /// </summary>
    internal void UpdateFundDestinations(IReadOnlyCollection<FundTransactionDestination> destinations)
    {
        _destinations.Clear();
        _destinations.AddRange(destinations);
    }

    /// <summary>
    /// Constructs a new default instance of this class
    /// </summary>
    protected FundTransaction()
        : base()
    {
        Source = null!;
    }

    /// <inheritdoc/>
    protected override AccountBalance PostToAccountBalance(AccountBalance existingAccountBalance, bool reverse) => existingAccountBalance;

    /// <inheritdoc/>
    protected override FundBalance AddToFundBalance(FundBalance existingFundBalance, bool reverse)
    {
        FundBalance newBalance = existingFundBalance;
        if (existingFundBalance.Fund.Id == Source.Fund.Id)
        {
            newBalance = newBalance.Debit(reverse ? -Amount : Amount);
        }
        FundTransactionDestination? destination = _destinations.FirstOrDefault(d => d.Fund.Id == existingFundBalance.Fund.Id);
        if (destination != null)
        {
            newBalance = newBalance.Credit(reverse ? -destination.Amount : destination.Amount);
        }
        return newBalance;
    }

    /// <inheritdoc/>
    protected override FundBalance PostToFundBalance(FundBalance existingFundBalance, AccountId accountId, bool reverse) => existingFundBalance;

    /// <inheritdoc/>
    protected override FundGoalTotals AddToFundGoalTotals(FundGoalTotals existingTotals, bool reverse)
    {
        FundGoalTotals newTotals = existingTotals;
        if (existingTotals.FundId == Source.Fund.Id)
        {
            decimal amount = reverse ? Amount : -Amount;
            newTotals = newTotals.Assign(amount, CountsTowardContribution(Source.Fund) ? amount : 0);
        }
        FundTransactionDestination? destination = _destinations.FirstOrDefault(destination => destination.Fund.Id == existingTotals.FundId);
        if (destination != null)
        {
            decimal amount = reverse ? -destination.Amount : destination.Amount;
            newTotals = newTotals.Assign(amount, CountsTowardContribution(destination.Fund) ? amount : 0);
        }
        return newTotals;
    }

    /// <summary>
    /// Determines whether this transfer's effect on the provided fund counts toward its planned contribution.
    /// Only transfers into or out of the Unassigned fund allocate income; transfers between other funds only
    /// move balances.
    /// </summary>
    private bool CountsTowardContribution(Fund fund) =>
        fund.IsUnassignedFund
        || Source.Fund.IsUnassignedFund
        || _destinations.Any(destination => destination.Fund.IsUnassignedFund);

    /// <inheritdoc/>
    protected override FundGoalTotals PostToFundGoalTotals(FundGoalTotals existingTotals, AccountId accountId, bool reverse) => existingTotals;

    /// <inheritdoc/>
    internal override void ReplaceLocation(Location source, Location target)
    {
    }
}
