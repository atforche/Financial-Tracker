using Domain.Funds;
using Domain.Transactions;
using Domain.Transactions.Accounts;
using Domain.Transactions.BalanceAdjustments;
using Domain.Transactions.Funds;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Data.Transactions;

/// <summary>
/// EF Core entity configuration for <see cref="Transaction"/> and its subtypes.
/// </summary>
internal sealed class TransactionConfiguration :
    IEntityTypeConfiguration<Transaction>,
    IEntityTypeConfiguration<AccountTransaction>,
    IEntityTypeConfiguration<FundTransaction>,
    IEntityTypeConfiguration<BalanceAdjustment>
{
    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<Transaction> builder)
    {
        builder.HasKey(transaction => transaction.Id);

        builder.HasIndex(transaction => new { transaction.Date, transaction.Sequence }).IsUnique();

        // An Account Transaction's type can change, which a discriminator can't, so the entity type is stored separately
        builder.HasDiscriminator<string>("Kind")
            .HasValue<AccountTransaction>("Account")
            .HasValue<FundTransaction>("Fund")
            .HasValue<BalanceAdjustment>("BalanceAdjustment");
    }

    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<AccountTransaction> builder)
    {
        // Expected Income Sources are owned by their Accounting Period, so this is a plain reference without a foreign key
        builder.Property(transaction => transaction.ExpectedIncomeSourceId)
            .HasColumnName("ExpectedIncomeSourceId")
            ;

        // Deleting a Recurring Charge clears both of these, so this doesn't need a foreign key either
        builder.Property(transaction => transaction.RecurringChargeId)
            ;
        builder.HasIndex(transaction => new { transaction.RecurringChargeId, transaction.RecurringChargeDate }).IsUnique();

        builder.OwnsOne(transaction => transaction.Source, sourceBuilder =>
        {
            sourceBuilder.Property<Guid?>("AccountId")
                .HasColumnName("SourceAccountId");
            sourceBuilder.Property(source => source.PostedDate)
                .HasColumnName("SourcePostedDate");
            sourceBuilder.Property<Guid?>("LocationId")
                .HasColumnName("SourceLocationId");
            sourceBuilder.Property(source => source.BuiltInParty)
                .HasColumnName("SourceBuiltInParty")
                .HasConversion<string>();
            sourceBuilder.HasOne(source => source.Account).WithMany().HasForeignKey("AccountId");
            sourceBuilder.Navigation(source => source.Account).AutoInclude();
            sourceBuilder.HasOne(source => source.Location).WithMany().HasForeignKey("LocationId").OnDelete(DeleteBehavior.Restrict);
            sourceBuilder.Navigation(source => source.Location).AutoInclude();
        });
        builder.Navigation(transaction => transaction.Source).IsRequired();

        builder.OwnsMany<AccountTransactionDestination>(nameof(AccountTransaction.Destinations), destinationBuilder =>
        {
            destinationBuilder.ToTable("TransactionDestinations");
            destinationBuilder.WithOwner().HasForeignKey("TransactionId");
            destinationBuilder.Property<int>("Id");
            destinationBuilder.HasKey("Id");
            destinationBuilder.Property<Guid?>("AccountId");
            destinationBuilder.Property(destination => destination.PostedDate);
            destinationBuilder.Property<Guid?>("LocationId");
            destinationBuilder.Property(destination => destination.BuiltInParty).HasConversion<string>();
            destinationBuilder.Property(destination => destination.Amount);
            destinationBuilder.HasOne(destination => destination.Account).WithMany().HasForeignKey("AccountId");
            destinationBuilder.Navigation(destination => destination.Account).AutoInclude();
            destinationBuilder.HasOne(destination => destination.Location).WithMany().HasForeignKey("LocationId").OnDelete(DeleteBehavior.Restrict);
            destinationBuilder.Navigation(destination => destination.Location).AutoInclude();

            destinationBuilder.OwnsMany<FundAmount>(nameof(AccountTransactionDestination.FundAssignments), fundAssignmentBuilder =>
            {
                fundAssignmentBuilder.ToTable("TransactionDestinationFundAssignments");
                fundAssignmentBuilder.WithOwner().HasForeignKey("DestinationId");
                fundAssignmentBuilder.Property<int>("Id");
                fundAssignmentBuilder.HasKey("Id");
            });
        });

        builder.OwnsMany<IncomeLine>(nameof(AccountTransaction.IncomeLines), incomeLineBuilder =>
        {
            incomeLineBuilder.ToTable("TransactionIncomeLines");
            incomeLineBuilder.WithOwner().HasForeignKey("TransactionId");
            incomeLineBuilder.Property<int>("Id");
            incomeLineBuilder.HasKey("Id");
        });

        builder.OwnsMany<IncomeDeduction>(nameof(AccountTransaction.IncomeDeductions), incomeDeductionBuilder =>
        {
            incomeDeductionBuilder.ToTable("TransactionIncomeDeductions");
            incomeDeductionBuilder.WithOwner().HasForeignKey("TransactionId");
            incomeDeductionBuilder.Property<int>("Id");
            incomeDeductionBuilder.HasKey("Id");
        });
    }

    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<FundTransaction> builder)
    {
        builder.OwnsOne(transaction => transaction.Source, sourceBuilder =>
        {
            sourceBuilder.Property<Guid>("FundId")
                .HasColumnName("FundTransaction_DebitFundId");
            sourceBuilder.HasOne(source => source.Fund).WithMany().HasForeignKey("FundId");
            sourceBuilder.Navigation(source => source.Fund).AutoInclude();
        });

        builder.OwnsMany<FundTransactionDestination>(nameof(FundTransaction.Destinations), destinationBuilder =>
        {
            destinationBuilder.ToTable("FundTransactionDestinations");
            destinationBuilder.WithOwner().HasForeignKey("FundTransactionId");
            destinationBuilder.Property<int>("Id");
            destinationBuilder.HasKey("Id");
            destinationBuilder.Property<Guid>("FundId")
                .HasColumnName("CreditFundId");
            destinationBuilder.Property(destination => destination.Amount)
                .HasColumnName("Amount");
            destinationBuilder.HasOne(destination => destination.Fund).WithMany().HasForeignKey("FundId");
            destinationBuilder.Navigation(destination => destination.Fund).AutoInclude();
        });
    }

    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<BalanceAdjustment> builder)
    {
        builder.Property<Guid>("AccountId")
            .HasColumnName("BalanceAdjustment_AccountId");
        builder.HasOne(transaction => transaction.Account).WithMany().HasForeignKey("AccountId");
        builder.Navigation(transaction => transaction.Account).AutoInclude();
    }
}
