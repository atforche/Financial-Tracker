namespace Models.Transactions;

/// <summary>
/// Model representing which of a recurring charge's dates a transaction pays
/// </summary>
public sealed class RecurringChargeLinkModel
{
    /// <summary>
    /// ID of the recurring charge
    /// </summary>
    public required Guid RecurringChargeId { get; init; }

    /// <summary>
    /// Date that the recurring charge was due, which can be different from when it was paid
    /// </summary>
    public required DateOnly Date { get; init; }
}
