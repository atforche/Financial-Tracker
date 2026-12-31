using Domain.Accounts;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Data.Accounts;

/// <summary>
/// EF Core entity configuration for a <see cref="AccountBalanceHistory"/>
/// </summary>
internal sealed class AccountBalanceHistoryConfiguration : IEntityTypeConfiguration<AccountBalanceHistory>
{
    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<AccountBalanceHistory> builder)
    {
        builder.HasKey(accountBalanceHistory => accountBalanceHistory.Id);

        builder.Property<Guid>("AccountId")
            .IsRequired();
        builder.HasOne(accountBalanceHistory => accountBalanceHistory.Account).WithMany().HasForeignKey("AccountId");
        builder.Navigation(accountBalanceHistory => accountBalanceHistory.Account).AutoInclude();
        builder.HasIndex("AccountId", nameof(AccountBalanceHistory.Date), nameof(AccountBalanceHistory.Sequence)).IsUnique();

        builder.HasIndex("AccountId", nameof(AccountBalanceHistory.AccountingPeriodId), nameof(AccountBalanceHistory.Date), nameof(AccountBalanceHistory.Sequence));
    }
}
