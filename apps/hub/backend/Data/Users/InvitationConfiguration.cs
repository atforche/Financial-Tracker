using Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Data.Users;

/// <summary>
/// Entity Framework Core configuration for invitations and the grants they carry.
/// </summary>
internal sealed class InvitationConfiguration : IEntityTypeConfiguration<Invitation>
{
    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<Invitation> builder)
    {
        builder.HasKey(invitation => invitation.Id);
        builder.Property(invitation => invitation.Email).HasMaxLength(UserEmail.MaximumLength).IsRequired();
        builder.Property(invitation => invitation.NormalizedEmail).HasMaxLength(UserEmail.MaximumLength).IsRequired();
        builder.Property(invitation => invitation.Status).HasConversion<string>().IsRequired();
        builder.HasIndex(invitation => new { invitation.NormalizedEmail, invitation.Status })
            .IsUnique()
            .HasFilter("\"Status\" = 'Pending'");

        builder.OwnsMany(invitation => invitation.Grants, grants =>
        {
            grants.ToTable("InvitationGrants");
            grants.WithOwner().HasForeignKey("InvitationId");
            grants.HasKey("InvitationId", nameof(InvitationGrant.AppId));
            grants.Property(grant => grant.AppId).HasMaxLength(64);
            grants.Property(grant => grant.Role).HasMaxLength(64).IsRequired();
        });
        builder.Navigation(invitation => invitation.Grants).HasField("_grants");

        builder.HasOne<User>().WithMany().HasForeignKey(invitation => invitation.InvitedByUserId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<User>().WithMany().HasForeignKey(invitation => invitation.AcceptedByUserId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<User>().WithMany().HasForeignKey(invitation => invitation.RevokedByUserId).OnDelete(DeleteBehavior.Restrict);
    }
}
