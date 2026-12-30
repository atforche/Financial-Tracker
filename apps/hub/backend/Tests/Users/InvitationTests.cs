using Domain.Users;

namespace Tests.Users;

/// <summary>
/// Tests for creating, accepting, and revoking invitations.
/// </summary>
public sealed class InvitationTests
{
    /// <summary>
    /// The bootstrap invitation makes its user an administrator, and is audited as a system change.
    /// </summary>
    [Fact]
    public async Task BootstrapInvitationCreatesAnAdministrator()
    {
        await using TestStore store = await TestStore.CreateAsync();

        Assert.True(store.Service.TryCreateBootstrapInvitation(
            "  Owner@Example.COM ", TestStore.Now, out Invitation? invitation, out IEnumerable<UserManagementError> errors));
        Assert.Empty(errors);
        _ = await store.Context.SaveChangesAsync();
        Assert.Equal("Owner@Example.COM", invitation!.Email);
        Assert.Equal("owner@example.com", invitation.NormalizedEmail);

        Assert.True(store.Service.TryResolveIdentity(
            "google-owner", "owner@example.com", true, "Owner", TestStore.Now, out User? user, out errors));
        Assert.Empty(errors);
        _ = await store.Context.SaveChangesAsync();

        Assert.True(user!.IsAdministrator);
        Assert.Empty(user.Grants);
        Assert.Equal(InvitationStatus.Accepted, invitation.Status);
        Assert.Equal(user.Id, invitation.AcceptedByUserId);
        Assert.Contains(store.Audits.GetAll(), audit =>
            audit.Action == AuditAction.InvitationCreated && audit.ActorUserId == null);
        Assert.Contains(store.Audits.GetAll(), audit =>
            audit.Action == AuditAction.InvitationAccepted && audit.ActorUserId == user.Id && audit.TargetUserId == user.Id);

        Assert.True(store.Service.TryCreateBootstrapInvitation("second@example.com", TestStore.Now, out Invitation? second, out _));
        Assert.Null(second);
    }

    /// <summary>
    /// Retrying the bootstrap for the same email creates nothing, and a different email conflicts.
    /// </summary>
    [Fact]
    public async Task BootstrapInvitationIsIdempotentForTheConfiguredEmail()
    {
        await using TestStore store = await TestStore.CreateAsync();
        Assert.True(store.Service.TryCreateBootstrapInvitation("owner@example.com", TestStore.Now, out _, out _));
        _ = await store.Context.SaveChangesAsync();

        Assert.True(store.Service.TryCreateBootstrapInvitation(
            "OWNER@example.com", TestStore.Now, out Invitation? duplicate, out IEnumerable<UserManagementError> errors));
        Assert.Null(duplicate);
        Assert.Empty(errors);
        Assert.False(store.Service.TryCreateBootstrapInvitation("other@example.com", TestStore.Now, out _, out errors));
        Assert.Contains(errors, error => error.Kind == UserManagementErrorKind.Conflict);
        Assert.False(store.Service.TryCreateBootstrapInvitation("not-an-email", TestStore.Now, out _, out errors));
        Assert.Contains(errors, error => error.Kind == UserManagementErrorKind.Validation);
    }

    /// <summary>
    /// Accepting an invitation gives the new user its grants.
    /// </summary>
    [Fact]
    public async Task AcceptedInvitationGivesItsGrants()
    {
        await using TestStore store = await TestStore.CreateAsync();
        User administrator = await store.AddUserAsync("admin", isAdministrator: true);

        User user = await store.InviteAndSignInAsync(
            administrator, "reader", new InvitationGrant("finance", "read-only"), new InvitationGrant("notes", "editor"));

        Assert.False(user.IsAdministrator);
        Assert.Equal("read-only", user.GetGrant("finance")?.Role);
        Assert.Equal("editor", user.GetGrant("notes")?.Role);
        Assert.True(store.Users.TryGetById(user.Id, out User? reloaded));
        Assert.Equal(2, reloaded.Grants.Count);
    }

    /// <summary>
    /// Invitations with invalid input are refused with an error for each problem.
    /// </summary>
    [Fact]
    public async Task InvalidInvitationsAreRefused()
    {
        await using TestStore store = await TestStore.CreateAsync();
        User administrator = await store.AddUserAsync("admin", isAdministrator: true);

        Assert.False(store.Service.TryCreateInvitation(
            administrator,
            "not-an-email",
            false,
            [new InvitationGrant("unknown", "standard"), new InvitationGrant("finance", "owner")],
            TestStore.Now.AddDays(-1),
            TestStore.Now,
            out _,
            out IEnumerable<UserManagementError> errors));
        Assert.Equal(["email", "appId", "role", "expiresAt"], errors.Select(error => error.Field));

        Assert.False(store.Service.TryCreateInvitation(
            administrator,
            "person@example.com",
            false,
            [new InvitationGrant("finance", "standard"), new InvitationGrant("finance", "read-only")],
            null,
            TestStore.Now,
            out _,
            out errors));
        Assert.Equal("grants", Assert.Single(errors).Field);
    }

    /// <summary>
    /// An email address can have one pending invitation, and an existing user cannot be invited again.
    /// </summary>
    [Fact]
    public async Task DuplicateInvitationsAreRefused()
    {
        await using TestStore store = await TestStore.CreateAsync();
        User administrator = await store.AddUserAsync("admin", isAdministrator: true);
        Assert.True(store.Service.TryCreateInvitation(
            administrator, "Person@Example.com", false, [], null, TestStore.Now, out _, out _));
        _ = await store.Context.SaveChangesAsync();

        Assert.False(store.Service.TryCreateInvitation(
            administrator, " person@example.com ", false, [], null, TestStore.Now, out _, out IEnumerable<UserManagementError> errors));
        Assert.Equal(UserManagementErrorKind.Conflict, Assert.Single(errors).Kind);
        Assert.False(store.Service.TryCreateInvitation(
            administrator, "admin@example.com", false, [], null, TestStore.Now, out _, out errors));
        Assert.Equal(UserManagementErrorKind.Conflict, Assert.Single(errors).Kind);
        _ = Assert.Single(store.Invitations.GetAll(), invitation => invitation.Status == InvitationStatus.Pending);
    }

    /// <summary>
    /// A revoked invitation can no longer be accepted, and cannot be revoked twice.
    /// </summary>
    [Fact]
    public async Task RevokedInvitationCannotBeAccepted()
    {
        await using TestStore store = await TestStore.CreateAsync();
        User administrator = await store.AddUserAsync("admin", isAdministrator: true);
        Assert.True(store.Service.TryCreateInvitation(
            administrator, "person@example.com", false, [], null, TestStore.Now, out Invitation? invitation, out _));
        _ = await store.Context.SaveChangesAsync();

        Assert.True(store.Service.TryRevokeInvitation(administrator, invitation!, TestStore.Now, out _));
        _ = await store.Context.SaveChangesAsync();

        Assert.True(store.Invitations.TryGetById(invitation!.Id, out Invitation? reloaded));
        Assert.Equal(InvitationStatus.Revoked, reloaded.Status);
        Assert.False(store.Service.TryRevokeInvitation(administrator, invitation, TestStore.Now, out IEnumerable<UserManagementError> errors));
        Assert.Equal(UserManagementErrorKind.Conflict, Assert.Single(errors).Kind);
        Assert.False(store.Service.TryResolveIdentity(
            "google-person", "person@example.com", true, "Person", TestStore.Now, out _, out _));
        Assert.Contains(store.Audits.GetAll(), audit => audit.Action == AuditAction.InvitationRevoked);
    }
}
