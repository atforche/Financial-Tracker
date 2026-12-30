using Data.Users;
using Domain.Users;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Tests.Users;

/// <summary>
/// Tests for the database schema and the migrator's bootstrap step.
/// </summary>
public sealed class DatabaseTests
{
    /// <summary>
    /// The migration creates the hub's tables and OpenIddict's, and only one pending invitation per email.
    /// </summary>
    [Fact]
    public async Task MigrationCreatesTheSchema()
    {
        await using TestStore store = await TestStore.CreateAsync();

        List<string> tables = await store.Context.Database
            .SqlQueryRaw<string>("SELECT name AS \"Value\" FROM sqlite_master WHERE type = 'table'")
            .ToListAsync();
        Assert.Superset(
            new HashSet<string>
            {
                "Users", "AppGrants", "Invitations", "InvitationGrants", "AuditEvents",
                "OpenIddictApplications", "OpenIddictAuthorizations", "OpenIddictScopes", "OpenIddictTokens",
            },
            tables.ToHashSet());
        Assert.Empty(await store.Context.Database.GetPendingMigrationsAsync());
        Assert.False(store.Context.Database.HasPendingModelChanges());
    }

    /// <summary>
    /// The bootstrap step creates one invitation, and creates nothing once an administrator exists.
    /// </summary>
    [Fact]
    public async Task BootstrapInvitationIsCreatedOnce()
    {
        await using TestStore store = await TestStore.CreateAsync();
        BootstrapInvitation bootstrap = new(store.Context);

        await bootstrap.CreateAsync("owner@example.com");
        await bootstrap.CreateAsync("owner@example.com");
        Invitation invitation = Assert.Single(store.Invitations.GetAll());
        Assert.True(invitation.IsAdministrator);
        _ = await Assert.ThrowsAsync<InvalidOperationException>(() => bootstrap.CreateAsync("not-an-email"));

        _ = await store.AddUserAsync("admin", isAdministrator: true);
        await bootstrap.CreateAsync("someone-else@example.com");
        _ = Assert.Single(store.Invitations.GetAll());

    }

    /// <summary>
    /// The partial index refuses a second pending invitation for the same email, even if the domain check is bypassed.
    /// </summary>
    [Fact]
    public async Task DatabaseRejectsDuplicatePendingInvitations()
    {
        await using TestStore store = await TestStore.CreateAsync();
        store.Invitations.Add(new Invitation("a@example.com", "a@example.com", false, [], null, null, TestStore.Now));
        store.Invitations.Add(new Invitation("A@example.com", "a@example.com", false, [], null, null, TestStore.Now));

        DbUpdateException error = await Assert.ThrowsAsync<DbUpdateException>(() => store.Context.SaveChangesAsync());
        _ = Assert.IsType<SqliteException>(error.InnerException);
    }
}
