using Domain.Users;

namespace Tests.Users;

/// <summary>
/// Tests for resolving a Google identity at sign-in.
/// </summary>
public sealed class SignInTests
{
    /// <summary>
    /// A returning user is found by Google subject, and their profile refreshes from Google.
    /// </summary>
    [Fact]
    public async Task ReturningUserProfileRefreshes()
    {
        await using TestStore store = await TestStore.CreateAsync();
        User user = await store.AddUserAsync("person");

        Assert.True(store.Service.TryResolveIdentity(
            "google-person", "Renamed@Example.com", true, "Renamed", TestStore.Now.AddDays(1), out User? resolved, out _));

        Assert.Equal(user.Id, resolved!.Id);
        Assert.Equal("Renamed@Example.com", resolved.Email);
        Assert.Equal("renamed@example.com", resolved.NormalizedEmail);
        Assert.Equal("Renamed", resolved.DisplayName);
        Assert.Equal(TestStore.Now.AddDays(1), resolved.LastSignInAt);
    }

    /// <summary>
    /// Every refused sign-in gives the same message, whichever rule refused it.
    /// </summary>
    [Fact]
    public async Task RefusedSignInsRevealNothing()
    {
        await using TestStore store = await TestStore.CreateAsync();
        User administrator = await store.AddUserAsync("admin", isAdministrator: true);
        User disabled = await store.AddUserAsync("disabled");
        _ = await store.AddUserAsync("taken");
        Assert.True(store.Service.TryDisable(administrator, disabled, TestStore.Now, out _));
        Assert.True(store.Service.TryCreateInvitation(
            administrator, "expiring@example.com", false, [], TestStore.Now.AddHours(1), TestStore.Now, out _, out _));
        _ = await store.Context.SaveChangesAsync();

        (string? Subject, string? Email, bool Verified)[] refused =
        [
            ("google-uninvited", "uninvited@example.com", true),
            ("google-admin", "admin@example.com", false),
            ("", "admin@example.com", true),
            (new string('x', 256), "admin@example.com", true),
            ("google-admin", "not-an-email", true),
            ("google-disabled", "disabled@example.com", true),
            ("google-admin", "taken@example.com", true),
            ("google-new", "taken@example.com", true),
            ("google-expiring", "expiring@example.com", true),
        ];
        foreach ((string? subject, string? email, bool verified) in refused)
        {
            Assert.False(store.Service.TryResolveIdentity(
                subject, email, verified, null, TestStore.Now.AddDays(1), out User? user, out IEnumerable<UserManagementError> errors));
            Assert.Null(user);
            Assert.Equal(UserManagementService.SignInRefusedMessage, Assert.Single(errors).Message);
        }
    }
}
