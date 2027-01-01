using Domain.Accounts;
using Domain.RecurringCharges;

namespace Domain.Transactions.Accounts;

/// <summary>
/// Everything about a <see cref="AccountTransaction"/> that is entered the same way when creating and updating it
/// </summary>
public record AccountTransactionDetails
{
    /// <summary>
    /// Where the money comes from
    /// </summary>
    public required AccountTransactionSource Source { get; init; }

    /// <summary>
    /// Where the money goes
    /// </summary>
    public required IReadOnlyCollection<AccountTransactionDestination> Destinations { get; init; }

    /// <summary>
    /// What the money is when it arrives in a tracked account from outside the tracked accounts, or null otherwise
    /// </summary>
    public IncomingMoney? IncomingMoney { get; init; }

    /// <summary>
    /// Optional breakdown of income before deductions
    /// </summary>
    public IReadOnlyCollection<IncomeLine> IncomeLines { get; init; } = [];

    /// <summary>
    /// Amounts taken out of the income lines
    /// </summary>
    public IReadOnlyCollection<IncomeDeduction> IncomeDeductions { get; init; } = [];

    /// <summary>
    /// ID of the Expected Income Source this income was planned as, or null when it is unplanned or not income
    /// </summary>
    public Guid? ExpectedIncomeSourceId { get; init; }

    /// <summary>
    /// Recurring Charge that this spending pays, or null when it doesn't pay any
    /// </summary>
    public RecurringCharge? RecurringCharge { get; init; }

    /// <summary>
    /// Date that the Recurring Charge being paid was due
    /// </summary>
    public DateOnly? RecurringChargeDate { get; init; }

    /// <summary>
    /// The type that follows from these details, or null when they can't be a single transaction
    /// </summary>
    public TransactionType? GetTransactionType()
    {
        bool hasTracked = Destinations.Any(IsTracked);
        bool hasUntracked = Destinations.Any(destination => !IsTracked(destination));
        if (Source.Account?.Type.IsTracked() == true)
        {
            return hasTracked && hasUntracked ? null : hasTracked ? TransactionType.Transfer : TransactionType.Spending;
        }
        if (hasTracked)
        {
            return Source.BuiltInParty != null ? TransactionType.Income : IncomingMoney switch
            {
                Accounts.IncomingMoney.Income => TransactionType.Income,
                Accounts.IncomingMoney.Refund => TransactionType.Refund,
                _ => null,
            };
        }
        return TransactionType.Transfer;
    }

    private static bool IsTracked(AccountTransactionDestination destination) => destination.Account?.Type.IsTracked() == true;
}
