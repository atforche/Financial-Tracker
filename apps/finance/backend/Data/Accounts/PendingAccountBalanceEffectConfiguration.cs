using Domain.Accounts;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Data.Accounts;

/// <summary>
/// EF Core entity configuration for a <see cref="PendingAccountBalanceEffect"/>.
/// </summary>
internal sealed class PendingAccountBalanceEffectConfiguration : IEntityTypeConfiguration<PendingAccountBalanceEffect>
{
    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<PendingAccountBalanceEffect> builder)
    {
        builder.HasKey(effect => effect.Id);

        builder.Property<Guid>("AccountId")
            .IsRequired();
        builder.HasOne(effect => effect.Account).WithMany().HasForeignKey("AccountId");
        builder.Navigation(effect => effect.Account).AutoInclude();

        builder.HasIndex("AccountId");
        builder.HasIndex(nameof(PendingAccountBalanceEffect.TransactionId), "AccountId").IsUnique();
    }
}
