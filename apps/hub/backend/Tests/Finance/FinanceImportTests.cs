using Data.Finance;
using Domain.Users;

namespace Tests.Finance;

/// <summary>
/// Tests of copying the Financial Tracker's users into the hub.
/// </summary>
public sealed class FinanceImportTests
{
    /// <summary>
    /// Each finance role becomes a finance grant, and administrators also get the hub's administrator flag.
    /// </summary>
    [Fact]
    public async Task RolesBecomeGrantsAndTheAdministratorFlag()
    {
        using var finance = FinanceDatabase.Create();
        Guid admin = finance.AddUser("admin", "Admin");
        Guid standard = finance.AddUser("standard", "Standard");
        Guid reader = finance.AddUser("reader", "ReadOnly", "Disabled");
        await using TestStore store = await TestStore.CreateAsync();

        Assert.Equal(3, await new FinanceImport(store.Context).ImportAsync(finance.FilePath));

        Assert.True(store.Users.TryGetById(admin, out User? adminUser));
        Assert.True(adminUser.IsAdministrator);
        Assert.Equal("standard", adminUser.GetGrant("finance")?.Role);
        Assert.Equal("admin", adminUser.GoogleSubject);
        Assert.Equal("admin@Example.com", adminUser.Email);
        Assert.Equal(TestStore.Now.AddDays(-30), adminUser.CreatedAt);
        Assert.True(store.Users.TryGetById(standard, out User? standardUser));
        Assert.False(standardUser.IsAdministrator);
        Assert.Equal("standard", standardUser.GetGrant("finance")?.Role);
        Assert.True(store.Users.TryGetById(reader, out User? readerUser));
        Assert.Equal("read-only", readerUser.GetGrant("finance")?.Role);
        Assert.Equal(UserStatus.Disabled, readerUser.Status);
    }

    /// <summary>
    /// Invitations keep their status and expiry, with the grant their role gives.
    /// </summary>
    [Fact]
    public async Task InvitationsCarryOver()
    {
        using var finance = FinanceDatabase.Create();
        Guid admin = finance.AddUser("admin", "Admin");
        Guid standard = finance.AddUser("standard", "Standard");
        Guid pending = finance.AddInvitation("new@example.com", "ReadOnly", "Pending", admin);
        Guid accepted = finance.AddInvitation("standard@example.com", "Standard", "Accepted", admin, standard);
        Guid revoked = finance.AddInvitation("gone@example.com", "Admin", "Revoked", admin);
        await using TestStore store = await TestStore.CreateAsync();

        _ = await new FinanceImport(store.Context).ImportAsync(finance.FilePath);

        Assert.True(store.Invitations.TryGetById(pending, out Invitation? pendingInvitation));
        Assert.True(pendingInvitation.IsAcceptable(TestStore.Now));
        Assert.Equal(TestStore.Now.AddDays(10), pendingInvitation.ExpiresAt);
        Assert.Equal(("finance", "read-only"), Assert.Single(pendingInvitation.Grants) is var grant ? (grant.AppId, grant.Role) : default);
        Assert.Same(pendingInvitation, store.Invitations.GetPendingByNormalizedEmail("new@example.com"));
        Assert.True(store.Invitations.TryGetById(accepted, out Invitation? acceptedInvitation));
        Assert.Equal(InvitationStatus.Accepted, acceptedInvitation.Status);
        Assert.Equal(standard, acceptedInvitation.AcceptedByUserId);
        Assert.True(store.Invitations.TryGetById(revoked, out Invitation? revokedInvitation));
        Assert.Equal(InvitationStatus.Revoked, revokedInvitation.Status);
        Assert.True(revokedInvitation.IsAdministrator);
    }

    /// <summary>
    /// Audit events keep their actor, target, and time, and a role change becomes the matching hub changes.
    /// </summary>
    [Fact]
    public async Task AuditEventsCarryOver()
    {
        using var finance = FinanceDatabase.Create();
        Guid admin = finance.AddUser("admin", "Admin");
        Guid standard = finance.AddUser("standard", "Standard");
        Guid invitation = finance.AddInvitation("standard@example.com", "Standard", "Accepted", admin, standard);
        finance.AddAuditEvent("InvitationCreated", admin, null, invitation, null, "Standard");
        finance.AddAuditEvent("InvitationAccepted", standard, standard, invitation, null, "Standard");
        finance.AddAuditEvent("RoleChanged", admin, standard, null, "Standard", "Admin");
        finance.AddAuditEvent("RoleChanged", admin, standard, null, "Admin", "ReadOnly");
        finance.AddAuditEvent("UserDisabled", admin, standard, null, null, null);
        finance.AddAuditEvent("DevelopmentUserBootstrapped", null, admin, null, null, "Admin");
        await using TestStore store = await TestStore.CreateAsync();

        _ = await new FinanceImport(store.Context).ImportAsync(finance.FilePath);

        IReadOnlyCollection<AuditEvent> events = store.Audits.GetAll();
        Assert.Equal(
            [
                (AuditAction.InvitationCreated, (string?)"finance", null, "standard"),
                (AuditAction.InvitationAccepted, "finance", null, "standard"),
                (AuditAction.GrantRoleChanged, "finance", "standard", "read-only"),
                (AuditAction.AdministratorAdded, null, null, null),
                (AuditAction.AdministratorRemoved, null, null, null),
                (AuditAction.UserDisabled, null, null, null),
                (AuditAction.DevelopmentUserBootstrapped, null, null, null),
            ],
            events.Select(audit => (audit.Action, audit.AppId, audit.PreviousValue, audit.NewValue)).Order());
        Assert.All(events, audit => Assert.Equal(TestStore.Now.AddDays(-10), audit.OccurredAt));
        AuditEvent disabled = events.Single(audit => audit.Action == AuditAction.UserDisabled);
        Assert.Equal((admin, standard), (disabled.ActorUserId, disabled.TargetUserId));
        Assert.Null(events.Single(audit => audit.Action == AuditAction.DevelopmentUserBootstrapped).ActorUserId);
    }

    /// <summary>
    /// Once the hub has users, the import does nothing, so restarting the migrator never copies users twice.
    /// </summary>
    [Fact]
    public async Task ImportRunsOnlyIntoAnEmptyHub()
    {
        using var finance = FinanceDatabase.Create();
        _ = finance.AddUser("admin", "Admin");
        await using TestStore store = await TestStore.CreateAsync();

        Assert.Equal(1, await new FinanceImport(store.Context).ImportAsync(finance.FilePath));
        Assert.Equal(0, await new FinanceImport(store.Context).ImportAsync(finance.FilePath));
        _ = Assert.Single(store.Users.GetAll());
    }
}
