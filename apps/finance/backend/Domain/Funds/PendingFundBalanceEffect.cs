namespace Domain.Funds;

/// <summary>
/// Persisted unposted Transaction effect for a Fund Balance.
/// </summary>
public sealed class PendingFundBalanceEffect : Entity
{
    /// <summary>
    /// Fund affected by this pending effect.
    /// </summary>
    public Fund Fund { get; init; }

    /// <summary>
    /// Transaction that created this pending effect.
    /// </summary>
    public Guid TransactionId { get; init; }

    /// <summary>
    /// Pending debit amount for the Fund.
    /// </summary>
    public decimal PendingDebitAmount { get; init; }

    /// <summary>
    /// Pending credit amount for the Fund.
    /// </summary>
    public decimal PendingCreditAmount { get; init; }

    /// <summary>
    /// Constructs a new instance of this class.
    /// </summary>
    internal PendingFundBalanceEffect(Fund fund, Guid transactionId, decimal pendingDebitAmount, decimal pendingCreditAmount)
        : base(Guid.NewGuid())
    {
        Fund = fund;
        TransactionId = transactionId;
        PendingDebitAmount = pendingDebitAmount;
        PendingCreditAmount = pendingCreditAmount;
    }

    /// <summary>
    /// Constructs a new instance of this class for EF Core.
    /// </summary>
    private PendingFundBalanceEffect()
    {
        Fund = null!;
    }
}
