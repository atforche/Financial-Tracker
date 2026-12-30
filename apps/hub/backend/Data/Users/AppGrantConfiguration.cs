using Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Data.Users;

/// <summary>
/// Entity Framework Core configuration for app grants.
/// </summary>
internal sealed class AppGrantConfiguration : IEntityTypeConfiguration<AppGrant>
{
    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<AppGrant> builder)
    {
        builder.ToTable("AppGrants");
        builder.HasKey(grant => new { grant.UserId, grant.AppId });
        builder.Property(grant => grant.AppId).HasMaxLength(64).IsRequired();
        builder.Property(grant => grant.Role).HasMaxLength(64).IsRequired();
        builder.HasOne<User>().WithMany().HasForeignKey(grant => grant.GrantedByUserId).OnDelete(DeleteBehavior.Restrict);
    }
}
