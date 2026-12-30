using Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Data.Users;

/// <summary>
/// Entity Framework Core configuration for users and their grants.
/// </summary>
internal sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.HasKey(user => user.Id);
        builder.Property(user => user.GoogleSubject).HasMaxLength(255).UseCollation("BINARY").IsRequired();
        builder.HasIndex(user => user.GoogleSubject).IsUnique();
        builder.Property(user => user.Email).HasMaxLength(UserEmail.MaximumLength).IsRequired();
        builder.Property(user => user.NormalizedEmail).HasMaxLength(UserEmail.MaximumLength).IsRequired();
        builder.HasIndex(user => user.NormalizedEmail).IsUnique();
        builder.Property(user => user.DisplayName).HasMaxLength(255);
        builder.Property(user => user.Status).HasConversion<string>().IsRequired();

        builder.HasMany(user => user.Grants).WithOne().HasForeignKey(grant => grant.UserId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(user => user.Grants).AutoInclude().HasField("_grants");
    }
}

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
