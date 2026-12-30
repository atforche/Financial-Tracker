using Domain.Accounts;
using Domain.FundGoals;
using Domain.Funds;
using Domain.Locations;

namespace Domain.Transactions;

/// <summary>
/// Abstract base class representing a Transaction
/// </summary>
public abstract class Transaction : Entity
{
    /// <summary>
    /// Type for this Transaction
    /// </summary>
    public TransactionType Type { get; protected set; }

    /// <summary>
    /// Accounting Period for this Transaction
    /// </summary>
    public Guid AccountingPeriodId { get; private set; }

    /// <summary>
    /// Date for this Transaction
    /// </summary>
    public DateOnly Date { get; internal set; }

    /// <summary>
    /// Sequence number for this Transaction
    /// </summary> 
    public int Sequence { get; internal set; }

    /// <summary>
    /// Optional note for this Transaction, or null when it has none
    /// </summary>
    public string? Note
    {
        get;
        internal set => field = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }

    /// <summary>
    /// Amount for this Transaction
    /// </summary>
    public decimal Amount { get; internal set; }

    /// <summary>
    /// Gets all Account IDs affected by this Transaction
    /// </summary>
    public abstract IEnumerable<Guid> GetAllAffectedAccountIds();

    /// <summary>
    /// Gets all Location IDs affected by this Transaction.
    /// </summary>
    public abstract IEnumerable<Guid> GetAllAffectedLocationIds();

    /// <summary>
    /// Gets the posted date for the provided account ID
    /// </summary>
    public abstract DateOnly? GetPostedDateForAccount(Guid accountId);

    /// <summary>
    /// Sets the posted date for the provided account ID
    /// </summary>
    internal abstract void SetPostedDate(Guid accountId, DateOnly? postedDate);

    /// <summary>
    /// Clears the posted dates for all affected accounts
    /// </summary>
    internal abstract void ClearPostedDates();

    /// <summary>
    /// Applies this Transaction to the provided existing Account Balance
    /// </summary>
    public AccountBalance ApplyToAccountBalance(
        AccountBalance existingAccountBalance,
        DateOnly? asOfDate = null,
        bool reverse = false)
    {
        AccountBalance newBalance = existingAccountBalance;
        DateOnly? postedDate = GetPostedDateForAccount(existingAccountBalance.Account.Id);
        if (postedDate != null && (asOfDate == null || postedDate == asOfDate))
        {
            newBalance = PostToAccountBalance(newBalance, reverse);
        }
        return newBalance;
    }

    /// <summary>
    /// Applies this Transaction's Account effect as a posted balance change.
    /// </summary>
    public AccountBalance ApplyAsPostedToAccountBalance(
        AccountBalance existingAccountBalance,
        bool reverse = false) =>
        PostToAccountBalance(existingAccountBalance, reverse);

    /// <summary>
    /// Gets all Fund IDs affected by this Transaction for the provided account ID
    /// </summary>
    public abstract IEnumerable<Guid> GetAllAffectedFundIds(Guid? accountId);

    /// <summary>
    /// Applies this Transaction to the provided existing Fund Balance
    /// </summary>
    public FundBalance ApplyToFundBalance(
        FundBalance existingFundBalance,
        DateOnly? asOfDate = null,
        Guid? accountId = null,
        bool reverse = false,
        bool postingOnly = false)
    {
        FundBalance newBalance = existingFundBalance;
        if (!postingOnly && (asOfDate == null || Date == asOfDate))
        {
            newBalance = AddToFundBalance(existingFundBalance, reverse);
        }
        foreach (Guid affectedAccountId in GetAllAffectedAccountIds())
        {
            if (accountId != null && affectedAccountId != accountId)
            {
                continue;
            }
            DateOnly? postedDate = GetPostedDateForAccount(affectedAccountId);
            if (postedDate != null && (asOfDate == null || postedDate == asOfDate))
            {
                newBalance = PostToFundBalance(newBalance, affectedAccountId, reverse);
            }
        }
        return newBalance;
    }

    /// <summary>
    /// Applies this Transaction's posted Fund effects for the supplied date.
    /// </summary>
    public FundBalance ApplyPostedEffectsToFundBalance(
        FundBalance existingFundBalance,
        DateOnly postedDate,
        bool reverse = false)
    {
        if (!GetAllAffectedAccountIds().Any())
        {
            return Date == postedDate ? AddToFundBalance(existingFundBalance, reverse) : existingFundBalance;
        }
        FundBalance newBalance = existingFundBalance;
        foreach (Guid accountId in GetAllAffectedAccountIds().Where(accountId => GetPostedDateForAccount(accountId) == postedDate))
        {
            newBalance = PostToFundBalance(newBalance, accountId, reverse);
        }
        return newBalance;
    }

    /// <summary>
    /// Applies this Transaction's Fund effects that have not yet posted to an Account.
    /// </summary>
    public FundBalance ApplyUnpostedEffectsToFundBalance(FundBalance existingFundBalance, bool reverse = false)
    {
        FundBalance newBalance = existingFundBalance;
        foreach (Guid accountId in GetAllAffectedAccountIds().Where(accountId => GetPostedDateForAccount(accountId) == null))
        {
            newBalance = PostToFundBalance(newBalance, accountId, reverse);
        }
        return newBalance;
    }

    /// <summary>
    /// Applies this Transaction to the provided Fund Goal totals.
    /// </summary>
    public FundGoalTotals ApplyToFundGoalTotals(
        FundGoalTotals existingTotals,
        DateOnly? asOfDate = null,
        Guid? accountId = null,
        bool reverse = false,
        bool postingOnly = false)
    {
        FundGoalTotals newTotals = existingTotals;
        if (!postingOnly && (asOfDate == null || Date == asOfDate))
        {
            newTotals = AddToFundGoalTotals(existingTotals, reverse);
        }
        foreach (Guid affectedAccountId in GetAllAffectedAccountIds())
        {
            if (accountId != null && affectedAccountId != accountId)
            {
                continue;
            }
            DateOnly? postedDate = GetPostedDateForAccount(affectedAccountId);
            if (postedDate != null && (asOfDate == null || postedDate == asOfDate))
            {
                newTotals = PostToFundGoalTotals(newTotals, affectedAccountId, reverse);
            }
        }
        return newTotals;
    }

    /// <summary>
    /// Applies all currently posted Fund Goal effects, regardless of their posting dates.
    /// </summary>
    public FundGoalTotals ApplyAllPostedEffectsToFundGoalTotals(FundGoalTotals existingTotals, bool reverse = false)
    {
        if (!GetAllAffectedAccountIds().Any())
        {
            return AddToFundGoalTotals(existingTotals, reverse);
        }
        FundGoalTotals newTotals = existingTotals;
        foreach (Guid accountId in GetAllAffectedAccountIds().Where(accountId => GetPostedDateForAccount(accountId) != null))
        {
            newTotals = PostToFundGoalTotals(newTotals, accountId, reverse);
        }
        return newTotals;
    }

    /// <summary>
    /// Gets the amount this Transaction contributes toward the Fund's expected contribution, whether or not it has posted.
    /// </summary>
    public virtual decimal GetExpectedContribution(Guid fundId) => 0;

    /// <summary>
    /// Constructs a new instance of this class
    /// </summary>
    internal Transaction(CreateTransactionRequest request, int sequence, TransactionType type)
        : base(Guid.NewGuid())
    {
        Type = type;
        AccountingPeriodId = request.AccountingPeriodId;
        Date = request.TransactionDate;
        Sequence = sequence;
        Note = request.Note;
        Amount = request.Amount;
    }

    /// <summary>
    /// Constructs a new default instance of this class
    /// </summary>
    protected Transaction() : base()
    {
    }

    /// <summary>
    /// Posts this Transaction to the provided account balance
    /// </summary>
    protected abstract AccountBalance PostToAccountBalance(AccountBalance existingAccountBalance, bool reverse);

    /// <summary>
    /// Adds this Transaction to the provided existing Fund Balance
    /// </summary>
    protected abstract FundBalance AddToFundBalance(FundBalance existingFundBalance, bool reverse);

    /// <summary>
    /// Posts this Transaction to the provided fund balance
    /// </summary>
    protected abstract FundBalance PostToFundBalance(FundBalance existingFundBalance, Guid accountId, bool reverse);

    /// <summary>
    /// Adds this Transaction to the provided Fund Goal totals.
    /// </summary>
    protected abstract FundGoalTotals AddToFundGoalTotals(FundGoalTotals existingTotals, bool reverse);

    /// <summary>
    /// Posts this Transaction to the provided Fund Goal totals.
    /// </summary>
    protected abstract FundGoalTotals PostToFundGoalTotals(FundGoalTotals existingTotals, Guid accountId, bool reverse);

    /// <summary>
    /// Replaces one Location with another while preserving Transaction values.
    /// </summary>
    internal abstract void ReplaceLocation(Location source, Location target);
}
