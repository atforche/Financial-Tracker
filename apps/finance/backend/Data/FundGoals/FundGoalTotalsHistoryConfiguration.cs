using Domain.FundGoals;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Data.FundGoals;

/// <summary>
/// EF Core configuration for Fund Goal totals history.
/// </summary>
internal sealed class FundGoalTotalsHistoryConfiguration : IEntityTypeConfiguration<FundGoalTotalsHistory>
{
    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<FundGoalTotalsHistory> builder)
    {
        builder.HasKey(history => history.Id);
        builder.HasIndex(history => new
        {
            history.FundId,
            history.AccountingPeriodId,
            history.Date,
            history.Sequence,
        }).IsUnique();
    }
}
