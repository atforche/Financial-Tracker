using Domain.RecurringCharges;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Data.RecurringCharges;

/// <summary>
/// EF Core configuration for a <see cref="RecurringCharge"/>.
/// </summary>
internal sealed class RecurringChargeConfiguration : IEntityTypeConfiguration<RecurringCharge>
{
    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<RecurringCharge> builder)
    {
        builder.HasKey(charge => charge.Id);
        builder.Property(charge => charge.Id).HasConversion(chargeId => chargeId.Value, value => new RecurringChargeId(value));

        builder.HasOne(charge => charge.Account).WithMany().IsRequired().OnDelete(DeleteBehavior.Restrict);
        builder.Navigation(charge => charge.Account).AutoInclude();

        builder.ComplexProperty(charge => charge.Interval);

        builder.OwnsMany(charge => charge.Destinations, destinationBuilder =>
        {
            destinationBuilder.ToTable("RecurringChargeDestinations");
            destinationBuilder.WithOwner().HasForeignKey("RecurringChargeId");
            destinationBuilder.Property<int>("Id");
            destinationBuilder.HasKey("Id");
            destinationBuilder.Ignore(destination => destination.PartyId);
            destinationBuilder.Ignore(destination => destination.Name);
            destinationBuilder.HasOne(destination => destination.Account).WithMany().OnDelete(DeleteBehavior.Restrict);
            destinationBuilder.Navigation(destination => destination.Account).AutoInclude();
            destinationBuilder.HasOne(destination => destination.Location).WithMany().OnDelete(DeleteBehavior.Restrict);
            destinationBuilder.Navigation(destination => destination.Location).AutoInclude();
            destinationBuilder.HasOne(destination => destination.Fund).WithMany().IsRequired().OnDelete(DeleteBehavior.Restrict);
            destinationBuilder.Navigation(destination => destination.Fund).AutoInclude();
        });

        builder.OwnsMany(charge => charge.Skips, skipBuilder =>
        {
            skipBuilder.ToTable("RecurringChargeSkips");
            skipBuilder.WithOwner().HasForeignKey("RecurringChargeId");
            skipBuilder.HasKey("RecurringChargeId", nameof(RecurringChargeSkip.Date));
        });
    }
}
