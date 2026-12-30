using Domain.Funds;

namespace Data.Funds;

/// <summary>
/// Repository for pending Fund Balance effects.
/// </summary>
public sealed class PendingFundBalanceEffectRepository(DatabaseContext databaseContext) : IFundPendingBalanceEffectRepository
{
    /// <inheritdoc/>
    public IReadOnlyCollection<PendingFundBalanceEffect> GetAllByFundIds(IReadOnlyCollection<Guid> fundIds) =>
        fundIds.Count == 0 ? [] : databaseContext.PendingFundBalanceEffects.Where(effect => fundIds.Contains(effect.Fund.Id)).ToList();

    /// <inheritdoc/>
    public IReadOnlyCollection<PendingFundBalanceEffect> GetAllByTransactionId(Guid transactionId) =>
        databaseContext.PendingFundBalanceEffects.Where(effect => effect.TransactionId == transactionId).ToList();

    /// <inheritdoc/>
    public void Add(PendingFundBalanceEffect effect) => databaseContext.Add(effect);

    /// <inheritdoc/>
    public void Delete(PendingFundBalanceEffect effect) => databaseContext.Remove(effect);
}
