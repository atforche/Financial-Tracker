namespace Models.Locations;

/// <summary>
/// API model for a payment that an Accounting Period will likely have but that isn't entered yet.
/// </summary>
public class UsualSpendingModel
{
    /// <summary>
    /// Location that is usually paid.
    /// </summary>
    public required LocationModel Location { get; init; }

    /// <summary>
    /// ID of the Account that paid last time.
    /// </summary>
    public required Guid AccountId { get; init; }

    /// <summary>
    /// Name of the Account that paid last time.
    /// </summary>
    public required string AccountName { get; init; }

    /// <summary>
    /// ID of the last Transaction.
    /// </summary>
    public required Guid LastTransactionId { get; init; }

    /// <summary>
    /// Amount of the last Transaction.
    /// </summary>
    public required decimal LastAmount { get; init; }

    /// <summary>
    /// True if the last two amounts were the same.
    /// </summary>
    public required bool IsAmountRepeated { get; init; }

    /// <summary>
    /// Date around which the next payment is expected.
    /// </summary>
    public required DateOnly ExpectedDate { get; init; }
}
