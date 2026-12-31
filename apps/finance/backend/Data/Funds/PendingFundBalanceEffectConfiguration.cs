using Domain.Funds;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Data.Funds;

/// <summary>
/// EF Core configuration for <see cref="PendingFundBalanceEffect"/>.
/// </summary>
internal sealed class PendingFundBalanceEffectConfiguration : IEntityTypeConfiguration<PendingFundBalanceEffect>
{
    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<PendingFundBalanceEffect> builder)
    {
        builder.HasKey(effect => effect.Id);

        builder.Property<Guid>("FundId").IsRequired();
        builder.HasOne(effect => effect.Fund).WithMany().HasForeignKey("FundId");
        builder.Navigation(effect => effect.Fund).AutoInclude();

        builder.HasIndex("FundId");
        builder.HasIndex(nameof(PendingFundBalanceEffect.TransactionId), "FundId").IsUnique();
    }
}
