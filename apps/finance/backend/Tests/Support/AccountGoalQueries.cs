using Domain.AccountGoals;
using Microsoft.Extensions.DependencyInjection;

namespace Tests.Support;

/// <summary>
/// Reads Account Goals directly from the test application's domain repository.
/// </summary>
internal sealed class AccountGoalQueries(FinancialTrackerApplicationFactory factory)
{
    /// <summary>
    /// Gets all Account Goals for an Account.
    /// </summary>
    public IReadOnlyCollection<AccountGoal> GetForAccount(Guid accountId)
    {
        using IServiceScope scope = factory.Services.CreateScope();
        IAccountGoalRepository repository = scope.ServiceProvider.GetRequiredService<IAccountGoalRepository>();
        return repository.GetAllByAccount(accountId);
    }

    /// <summary>
    /// Gets all Account Goals for an Accounting Period.
    /// </summary>
    public IReadOnlyCollection<AccountGoal> GetForPeriod(Guid accountingPeriodId)
    {
        using IServiceScope scope = factory.Services.CreateScope();
        IAccountGoalRepository repository = scope.ServiceProvider.GetRequiredService<IAccountGoalRepository>();
        return repository.GetAllByAccountingPeriod(accountingPeriodId);
    }
}
