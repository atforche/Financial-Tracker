using Domain.Funds;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Data.Funds;

/// <summary>
/// EF Core entity configuration for a <see cref="FundBalanceHistory"/>
/// </summary>
internal sealed class FundBalanceHistoryConfiguration : IEntityTypeConfiguration<FundBalanceHistory>
{
    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<FundBalanceHistory> builder)
    {
        builder.HasKey(fundBalanceHistory => fundBalanceHistory.Id);

        builder.Property<Guid>("FundId")
            .IsRequired();
        builder.HasOne(fundBalanceHistory => fundBalanceHistory.Fund).WithMany().HasForeignKey("FundId");
        builder.Navigation(fundBalanceHistory => fundBalanceHistory.Fund).AutoInclude();
        builder.HasIndex("FundId", nameof(FundBalanceHistory.Date), nameof(FundBalanceHistory.Sequence)).IsUnique();

        builder.HasIndex("FundId", nameof(FundBalanceHistory.AccountingPeriodId), nameof(FundBalanceHistory.Date), nameof(FundBalanceHistory.Sequence));
    }
}
