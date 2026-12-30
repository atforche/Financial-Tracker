using Domain.Users;
using Microsoft.EntityFrameworkCore;

namespace Tests.Users;

/// <summary>
/// Tests for changing grants, the administrator flag, and user status.
/// </summary>
public sealed class AdministrationTests
{
    /// <summary>
    /// Grants can be added, changed, and removed, and each change is audited with its values.
    /// </summary>
    [Fact]
    public async Task GrantLifecycleIsAudited()
    {
        await using TestStore store = await TestStore.CreateAsync();
        User administrator = await store.AddUserAsync("admin", isAdministrator: true);
        User user = await store.AddUserAsync("person");

        Assert.True(store.Service.TrySetGrant(administrator, user, "finance", "read-only", TestStore.Now, out _));
        Assert.True(store.Service.TrySetGrant(administrator, user, "finance", "standard", TestStore.Now, out _));
        Assert.False(store.Service.TrySetGrant(
            administrator, user, "finance", "standard", TestStore.Now, out IEnumerable<UserManagementError> errors));
        Assert.Equal(UserManagementErrorKind.Conflict, Assert.Single(errors).Kind);
        Assert.False(store.Service.TrySetGrant(administrator, user, "finance", "owner", TestStore.Now, out errors));
        Assert.Equal("role", Assert.Single(errors).Field);
        Assert.False(store.Service.TrySetGrant(administrator, user, "unknown", "standard", TestStore.Now, out errors));
        Assert.Equal("appId", Assert.Single(errors).Field);
        _ = await store.Context.SaveChangesAsync();

        AppGrant grant = Assert.Single(user.Grants);
        Assert.Equal("standard", grant.Role);
        Assert.Equal(administrator.Id, grant.GrantedByUserId);

        Assert.True(store.Service.TryRemoveGrant(administrator, user, "finance", TestStore.Now, out _));
        Assert.False(store.Service.TryRemoveGrant(administrator, user, "finance", TestStore.Now, out errors));
        Assert.Equal(UserManagementErrorKind.Conflict, Assert.Single(errors).Kind);
        _ = await store.Context.SaveChangesAsync();

        Assert.Empty(await store.Context.Set<AppGrant>().ToListAsync());
        Assert.Equal(
            [
                (AuditAction.GrantAdded, null, "read-only"),
                (AuditAction.GrantRoleChanged, "read-only", "standard"),
                (AuditAction.GrantRemoved, "standard", null),
            ],
            store.Audits.GetAll()
                .Where(audit => audit.AppId == "finance")
                .OrderBy(audit => audit.Action)
                .Select(audit => (audit.Action, audit.PreviousValue, audit.NewValue)));
    }

    /// <summary>
    /// The final active administrator keeps the flag and stays enabled.
    /// </summary>
    [Fact]
    public async Task FinalActiveAdministratorIsProtected()
    {
        await using TestStore store = await TestStore.CreateAsync();
        User administrator = await store.AddUserAsync("admin", isAdministrator: true);
        User user = await store.AddUserAsync("person");

        Assert.False(store.Service.TrySetAdministrator(
            administrator, administrator, false, TestStore.Now, out IEnumerable<UserManagementError> errors));
        Assert.Equal(UserManagementErrorKind.Conflict, Assert.Single(errors).Kind);
        Assert.False(store.Service.TryDisable(administrator, administrator, TestStore.Now, out errors));
        Assert.Equal(UserManagementErrorKind.Conflict, Assert.Single(errors).Kind);

        Assert.True(store.Service.TrySetAdministrator(administrator, user, true, TestStore.Now, out _));
        Assert.False(store.Service.TrySetAdministrator(administrator, user, true, TestStore.Now, out errors));
        Assert.Equal(UserManagementErrorKind.Conflict, Assert.Single(errors).Kind);
        _ = await store.Context.SaveChangesAsync();

        Assert.True(store.Service.TrySetAdministrator(user, administrator, false, TestStore.Now, out _));
        Assert.False(store.Service.TrySetAdministrator(user, administrator, false, TestStore.Now, out errors));
        Assert.Equal(UserManagementErrorKind.Conflict, Assert.Single(errors).Kind);
        _ = await store.Context.SaveChangesAsync();
        Assert.Contains(store.Audits.GetAll(), audit => audit.Action == AuditAction.AdministratorAdded);
        Assert.Contains(store.Audits.GetAll(), audit => audit.Action == AuditAction.AdministratorRemoved);
    }

    /// <summary>
    /// Users can be disabled and enabled again, and neither can be repeated.
    /// </summary>
    [Fact]
    public async Task UsersCanBeDisabledAndEnabled()
    {
        await using TestStore store = await TestStore.CreateAsync();
        User administrator = await store.AddUserAsync("admin", isAdministrator: true);
        User user = await store.AddUserAsync("person");

        Assert.True(store.Service.TryDisable(administrator, user, TestStore.Now, out _));
        Assert.False(store.Service.TryDisable(administrator, user, TestStore.Now, out IEnumerable<UserManagementError> errors));
        Assert.Equal(UserManagementErrorKind.Conflict, Assert.Single(errors).Kind);
        Assert.Equal(UserStatus.Disabled, user.Status);
        Assert.True(store.Service.TryEnable(administrator, user, TestStore.Now, out _));
        Assert.False(store.Service.TryEnable(administrator, user, TestStore.Now, out errors));
        Assert.Equal(UserManagementErrorKind.Conflict, Assert.Single(errors).Kind);
        Assert.Equal(UserStatus.Active, user.Status);
    }

    /// <summary>
    /// Only an active administrator can change users and invitations.
    /// </summary>
    [Fact]
    public async Task OnlyActiveAdministratorsCanAdminister()
    {
        await using TestStore store = await TestStore.CreateAsync();
        User administrator = await store.AddUserAsync("admin", isAdministrator: true);
        User member = await store.AddUserAsync("member");
        User target = await store.AddUserAsync("target");
        Assert.True(store.Service.TryCreateInvitation(
            administrator, "person@example.com", false, [], null, TestStore.Now, out Invitation? invitation, out _));

        IEnumerable<UserManagementError>[] refusals =
        [
            Refuse(store.Service.TryCreateInvitation(member, "other@example.com", false, [], null, TestStore.Now, out _, out IEnumerable<UserManagementError> e1), e1),
            Refuse(store.Service.TryRevokeInvitation(member, invitation!, TestStore.Now, out IEnumerable<UserManagementError> e2), e2),
            Refuse(store.Service.TrySetGrant(member, target, "finance", "standard", TestStore.Now, out IEnumerable<UserManagementError> e3), e3),
            Refuse(store.Service.TryRemoveGrant(member, target, "finance", TestStore.Now, out IEnumerable<UserManagementError> e4), e4),
            Refuse(store.Service.TrySetAdministrator(member, target, true, TestStore.Now, out IEnumerable<UserManagementError> e5), e5),
            Refuse(store.Service.TryDisable(member, target, TestStore.Now, out IEnumerable<UserManagementError> e6), e6),
            Refuse(store.Service.TryEnable(member, target, TestStore.Now, out IEnumerable<UserManagementError> e7), e7),
        ];
        Assert.All(refusals, errors => Assert.Contains(errors, error => error.Kind == UserManagementErrorKind.Forbidden));
    }

    /// <summary>
    /// The database refuses two users with the same Google subject.
    /// </summary>
    [Fact]
    public async Task DatabaseRejectsDuplicateGoogleSubjects()
    {
        await using TestStore store = await TestStore.CreateAsync();
        store.Users.Add(new User("same", "first@example.com", "first@example.com", null, false, TestStore.Now));
        store.Users.Add(new User("same", "second@example.com", "second@example.com", null, false, TestStore.Now));

        _ = await Assert.ThrowsAsync<DbUpdateException>(() => store.Context.SaveChangesAsync());
    }

    private static IEnumerable<UserManagementError> Refuse(bool succeeded, IEnumerable<UserManagementError> errors)
    {
        Assert.False(succeeded);
        return errors;
    }
}
