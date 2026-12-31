using Domain.Users;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Data.Users;

/// <summary>
/// Entity Framework Core configuration for the audit log.
/// </summary>
internal sealed class AuditEventConfiguration : IEntityTypeConfiguration<AuditEvent>
{
    /// <inheritdoc/>
    public void Configure(EntityTypeBuilder<AuditEvent> builder)
    {
        builder.HasKey(auditEvent => auditEvent.Id);
        builder.Property(auditEvent => auditEvent.Action).HasConversion<string>().IsRequired();
        builder.Property(auditEvent => auditEvent.AppId).HasMaxLength(64);
        builder.Property(auditEvent => auditEvent.PreviousValue).HasMaxLength(64);
        builder.Property(auditEvent => auditEvent.NewValue).HasMaxLength(64);
        builder.HasIndex(auditEvent => auditEvent.OccurredAt);
        builder.HasIndex(auditEvent => auditEvent.TargetUserId);

        builder.HasOne<User>().WithMany().HasForeignKey(auditEvent => auditEvent.ActorUserId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<User>().WithMany().HasForeignKey(auditEvent => auditEvent.TargetUserId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<Invitation>().WithMany().HasForeignKey(auditEvent => auditEvent.TargetInvitationId).OnDelete(DeleteBehavior.Restrict);
    }
}
