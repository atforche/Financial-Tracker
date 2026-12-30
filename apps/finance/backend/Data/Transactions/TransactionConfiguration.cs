using Domain.AccountingPeriods;
using Domain.Accounts;
using Domain.Funds;
using Domain.Locations;
using Domain.RecurringCharges;
using Domain.Transactions;
using Domain.Transactions.Accounts;
using Domain.Transactions.BalanceAdjustments;
using Domain.Transactions.Funds;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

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
    private static readonly ValueConverter<AccountId, Guid> AccountIdConverter =
        new(accountId => accountId.Value, value => new AccountId(value));

    private static readonly ValueConverter<AccountId?, Guid?> NullableAccountIdConverter =
        new(accountId => ConvertNullableAccountIdToGuid(accountId), value => ConvertGuidToNullableAccountId(value));

    private static readonly ValueConverter<FundId, Guid> FundIdConverter =
        new(fundId => fundId.Value, value => new FundId(value));

    private static readonly ValueConverter<LocationId?, Guid?> NullableLocationIdConverter =
        new(locationId => ConvertNullableLocationIdToGuid(locationId), value => ConvertGuidToNullableLocationId(value));

    private static Guid? ConvertNullableAccountIdToGuid(AccountId? accountId)
    {
        if (accountId is null)
        {
            return null;
        }
        return accountId.Value;
    }

    private static AccountId? ConvertGuidToNullableAccountId(Guid? value)
    {
        if (value is null)
        {
            return null;
        }
        return new AccountId(value.Value);
    }

    private static Guid? ConvertNullableLocationIdToGuid(LocationId? locationId) => locationId?.Value;

    private static LocationId? ConvertGuidToNullableLocationId(Guid? value) => value == null ? null : new LocationId(value.Value);

    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<Transaction> builder)
    {
        builder.HasKey(transaction => transaction.Id);
        builder.Property(transaction => transaction.Id).HasConversion(transactionId => transactionId.Value, value => new TransactionId(value));

        builder.Property(transaction => transaction.AccountingPeriodId)
            .HasConversion(accountingPeriodId => accountingPeriodId.Value, value => new AccountingPeriodId(value));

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
            .HasConversion(
                expectedIncomeSourceId => expectedIncomeSourceId == null ? (Guid?)null : expectedIncomeSourceId.Value,
                value => value == null ? null : new ExpectedIncomeSourceId(value.Value));

        // Deleting a Recurring Charge clears both of these, so this doesn't need a foreign key either
        builder.Property(transaction => transaction.RecurringChargeId)
            .HasConversion(
                recurringChargeId => recurringChargeId == null ? (Guid?)null : recurringChargeId.Value,
                value => value == null ? null : new RecurringChargeId(value.Value));
        builder.HasIndex(transaction => new { transaction.RecurringChargeId, transaction.RecurringChargeDate }).IsUnique();

        builder.OwnsOne(transaction => transaction.Source, sourceBuilder =>
        {
            sourceBuilder.Property<AccountId?>("AccountId")
                .HasColumnName("SourceAccountId")
                .HasConversion(NullableAccountIdConverter);
            sourceBuilder.Property(source => source.PostedDate)
                .HasColumnName("SourcePostedDate");
            sourceBuilder.Property<LocationId?>("LocationId")
                .HasColumnName("SourceLocationId")
                .HasConversion(NullableLocationIdConverter);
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
            destinationBuilder.Property<AccountId?>("AccountId")
                .HasConversion(NullableAccountIdConverter);
            destinationBuilder.Property(destination => destination.PostedDate);
            destinationBuilder.Property<LocationId?>("LocationId")
                .HasConversion(NullableLocationIdConverter);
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
                fundAssignmentBuilder.Property(fundAssignment => fundAssignment.FundId)
                    .HasConversion(FundIdConverter);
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
            sourceBuilder.Property<FundId>("FundId")
                .HasColumnName("FundTransaction_DebitFundId")
                .HasConversion(FundIdConverter);
            sourceBuilder.HasOne(source => source.Fund).WithMany().HasForeignKey("FundId");
            sourceBuilder.Navigation(source => source.Fund).AutoInclude();
        });

        builder.OwnsMany<FundTransactionDestination>(nameof(FundTransaction.Destinations), destinationBuilder =>
        {
            destinationBuilder.ToTable("FundTransactionDestinations");
            destinationBuilder.WithOwner().HasForeignKey("FundTransactionId");
            destinationBuilder.Property<int>("Id");
            destinationBuilder.HasKey("Id");
            destinationBuilder.Property<FundId>("FundId")
                .HasColumnName("CreditFundId")
                .HasConversion(FundIdConverter);
            destinationBuilder.Property(destination => destination.Amount)
                .HasColumnName("Amount");
            destinationBuilder.HasOne(destination => destination.Fund).WithMany().HasForeignKey("FundId");
            destinationBuilder.Navigation(destination => destination.Fund).AutoInclude();
        });
    }

    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<BalanceAdjustment> builder)
    {
        builder.Property<AccountId>("AccountId")
            .HasColumnName("BalanceAdjustment_AccountId")
            .HasConversion(AccountIdConverter);
        builder.HasOne(transaction => transaction.Account).WithMany().HasForeignKey("AccountId");
        builder.Navigation(transaction => transaction.Account).AutoInclude();
    }
}
