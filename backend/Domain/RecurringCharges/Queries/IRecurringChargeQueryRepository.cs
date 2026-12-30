namespace Domain.RecurringCharges.Queries;

/// <summary>
/// Reads Recurring Charges and the spending around them
/// </summary>
public interface IRecurringChargeQueryRepository
{
    /// <summary>
    /// Gets every Recurring Charge
    /// </summary>
    Task<IReadOnlyCollection<RecurringCharge>> GetAllAsync(CancellationToken cancellationToken);

    /// <summary>
    /// Gets every payment that is linked to a Recurring Charge
    /// </summary>
    Task<IReadOnlyCollection<RecurringChargePayment>> GetPaymentsAsync(CancellationToken cancellationToken);

    /// <summary>
    /// Gets the spending since the specified date that isn't linked to a Recurring Charge, except where
    /// the user doesn't want suggestions
    /// </summary>
    Task<IReadOnlyCollection<UnlinkedPayment>> GetUnlinkedPaymentsAsync(DateOnly since, CancellationToken cancellationToken);
}
