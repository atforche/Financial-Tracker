using Domain.Accounts;
using Domain.Transactions.Accounts;

namespace Domain.RecurringCharges;

/// <summary>
/// Everything about a <see cref="RecurringCharge"/> that can be changed after creating it
/// </summary>
public record UpdateRecurringChargeRequest
{
    /// <summary>
    /// Account that usually pays the charge
    /// </summary>
    public required Account Account { get; init; }

    /// <summary>
    /// Accounts and locations that the charge sends money to
    /// </summary>
    public required IReadOnlyList<RecurringChargeDestination> Destinations { get; init; }

    /// <summary>
    /// How often the charge happens
    /// </summary>
    public required RecurringChargeInterval Interval { get; init; }

    /// <summary>
    /// Next date to expect the charge
    /// </summary>
    public required DateOnly NextDate { get; init; }
}

/// <summary>
/// Request to create a <see cref="RecurringCharge"/>
/// </summary>
public sealed record CreateRecurringChargeRequest : UpdateRecurringChargeRequest
{
    /// <summary>
    /// Transactions that already paid the charge
    /// </summary>
    public IReadOnlyCollection<AccountTransaction> PastPayments { get; init; } = [];
}
