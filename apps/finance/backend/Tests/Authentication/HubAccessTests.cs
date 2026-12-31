using System.Net;
using System.Net.Http.Headers;
using Models.Users;

namespace Tests.Authentication;

/// <summary>
/// Tests that the Financial Tracker admits the hub's access tokens for it, by role.
/// </summary>
public sealed class HubAccessTests
{
    /// <summary>
    /// The standard role reads and changes finances, and is described as the signed-in user.
    /// </summary>
    [Fact]
    public async Task StandardUsersReadAndWrite()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();

        CurrentUserModel user = await test.Api.GetAsync<CurrentUserModel>("/users/me");
        using HttpResponseMessage write = await test.Api.PostResponseAsync("/funds", new { });

        Assert.Equal(HubTokens.TestUserId, user.Id);
        Assert.Equal(UserRoleModel.Standard, user.Role);
        Assert.Equal("Test user", user.Name);
        Assert.Equal("test-user@example.test", user.Email);
        Assert.NotEqual(HttpStatusCode.Forbidden, write.StatusCode);
        Assert.NotEqual(HttpStatusCode.Unauthorized, write.StatusCode);
    }

    /// <summary>
    /// The read-only role reads but cannot change anything.
    /// </summary>
    [Fact]
    public async Task ReadOnlyUsersOnlyRead()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        test.Api.AuthenticateAs("read-only");

        CurrentUserModel user = await test.Api.GetAsync<CurrentUserModel>("/users/me");
        using HttpResponseMessage read = await test.Api.GetResponseAsync("/locations");
        using HttpResponseMessage write = await test.Api.PostResponseAsync("/funds", new { });

        Assert.Equal(UserRoleModel.ReadOnly, user.Role);
        Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, write.StatusCode);
    }

    /// <summary>
    /// A role the Financial Tracker doesn't know is refused, even for reads.
    /// </summary>
    [Fact]
    public async Task UnknownRolesAreRefused()
    {
        await using FinancialTrackerTestContext test = await FinancialTrackerTestContext.CreateAsync();
        test.Api.AuthenticateAs("administrator");

        using HttpResponseMessage me = await test.Api.GetResponseAsync("/users/me");
        using HttpResponseMessage read = await test.Api.GetResponseAsync("/locations");

        Assert.Equal(HttpStatusCode.Forbidden, me.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, read.StatusCode);
    }

    /// <summary>
    /// A request without a token, or with a token for another app, is not signed in.
    /// </summary>
    [Fact]
    public async Task OtherTokensAreNotSignedIn()
    {
        using FinancialTrackerApplicationFactory factory = new();
        await factory.InitializeDatabaseAsync();
        using HttpClient client = factory.CreateClient();

        using HttpResponseMessage missing = await client.GetAsync(new Uri("/locations", UriKind.Relative));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", factory.Tokens.Create(audience: "hub"));
        using HttpResponseMessage otherApp = await client.GetAsync(new Uri("/locations", UriKind.Relative));

        Assert.Equal(HttpStatusCode.Unauthorized, missing.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, otherApp.StatusCode);
    }
}
