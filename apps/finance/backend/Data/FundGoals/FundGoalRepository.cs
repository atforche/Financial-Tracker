using System.Diagnostics.CodeAnalysis;
using Domain.FundGoals;
using Microsoft.EntityFrameworkCore;

namespace Data.FundGoals;

/// <summary>
/// Repository that allows Fund Goals to be persisted to the database
/// </summary>
public sealed class FundGoalRepository(DatabaseContext databaseContext) : IFundGoalRepository
{
    /// <inheritdoc/>
    public FundGoal GetById(Guid id) => databaseContext.FundGoals.AsSplitQuery().Single(fundGoal => fundGoal.Id == id);

    /// <inheritdoc/>
    public bool TryGetById(Guid id, [NotNullWhen(true)] out FundGoal? fundGoal)
    {
        fundGoal = databaseContext.FundGoals.AsSplitQuery().SingleOrDefault(fundGoal => fundGoal.Id == id)
            ?? databaseContext.FundGoals.Local.SingleOrDefault(fundGoal => fundGoal.Id == id);
        return fundGoal != null;
    }

    /// <inheritdoc/>
    public IReadOnlyCollection<FundGoal> GetAllByFund(Guid fundId) =>
        databaseContext.FundGoals.AsSplitQuery().Where(fundGoal => fundGoal.Fund.Id == fundId).ToList();

    /// <inheritdoc/>
    public IReadOnlyCollection<FundGoal> GetAllByAccountingPeriod(Guid? accountingPeriodId) =>
        databaseContext.FundGoals.AsSplitQuery().Where(fundGoal => fundGoal.AccountingPeriod == null
            ? accountingPeriodId == null
            : fundGoal.AccountingPeriod.Id == accountingPeriodId).ToList();

    /// <inheritdoc/>
    public IReadOnlyCollection<FundGoal> GetAllByAccountingPeriods(IReadOnlyCollection<Guid> accountingPeriodIds) =>
        databaseContext.FundGoals.AsSplitQuery()
            .Where(fundGoal => fundGoal.AccountingPeriod != null && accountingPeriodIds.Contains(fundGoal.AccountingPeriod.Id))
            .ToList();

    /// <inheritdoc/>
    public FundGoal? GetByFundAndAccountingPeriod(Guid fundId, Guid? accountingPeriodId) =>
        databaseContext.FundGoals.AsSplitQuery().SingleOrDefault(fundGoal => fundGoal.Fund.Id == fundId && (fundGoal.AccountingPeriod == null
            ? accountingPeriodId == null
            : fundGoal.AccountingPeriod.Id == accountingPeriodId))
        ?? databaseContext.FundGoals.Local.SingleOrDefault(fundGoal => fundGoal.Fund.Id == fundId && (fundGoal.AccountingPeriod == null
            ? accountingPeriodId == null
            : fundGoal.AccountingPeriod.Id == accountingPeriodId));

    /// <inheritdoc/>
    public bool TryAdd(FundGoal fundGoal)
    {
        if (GetByFundAndAccountingPeriod(fundGoal.Fund.Id, fundGoal.AccountingPeriod?.Id) != null)
        {
            return false;
        }
        databaseContext.Add(fundGoal);
        return true;
    }

    /// <inheritdoc/>
    public void Delete(FundGoal fundGoal) => databaseContext.Remove(fundGoal);
}
