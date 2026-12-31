using System.Net;
using Data.Users;
using Domain.Users;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Rest.Authentication;

namespace Tests.SignIn;

/// <summary>
/// Tests of the whole sign-in flow, from an app's redirect to refreshed tokens, as development identities.
/// </summary>
public sealed class SignInFlowTests
{
    /// <summary>
    /// A user with a grant gets a signed, unencrypted access token for the app, with their role, and can refresh it.
    /// </summary>
    [Fact]
    public async Task UserWithGrantGetsTokensForTheApp()
    {
        await using HubFactory factory = new();
        using HttpClient browser = TestAppClient.CreateBrowser(factory);
        using TestAppClient finance = new(factory, "finance", HubFactory.FinanceUrl, browser);

        TokenResult tokens = await finance.SignInForTokensAsync("local-standard");

        Assert.Equal(HttpStatusCode.OK, tokens.Status);
        TokenValidationResult access = await ValidateAsync(factory, tokens.AccessToken);
        Assert.True(access.IsValid, access.Exception?.Message);
        Assert.Equal("standard", access.Claims["role"]);
        Assert.Equal("Standard user", access.Claims["name"]);
        Assert.Equal(await GetUserIdAsync(factory, "local-standard"), Guid.Parse((string)access.Claims["sub"]));
        Assert.False(access.Claims.ContainsKey(HubSession.SignedInAtClaim));
        Assert.Equal(3, tokens.AccessToken!.Split('.').Length);
        Assert.NotNull(tokens.IdentityToken);

        TokenResult refreshed = await finance.RefreshAsync(tokens.RefreshToken);
        Assert.Equal(HttpStatusCode.OK, refreshed.Status);
        Assert.NotEqual(tokens.RefreshToken, refreshed.RefreshToken);
        Assert.True((await ValidateAsync(factory, refreshed.AccessToken)).IsValid);
    }

    /// <summary>
    /// A user without a grant for an app is sent back to it with an access-denied error.
    /// </summary>
    [Fact]
    public async Task UserWithoutGrantIsDenied()
    {
        await using HubFactory factory = new();
        using HttpClient browser = TestAppClient.CreateBrowser(factory);
        using TestAppClient notes = new(factory, "notes", "https://notes.example.test/", browser);

        (Uri callback, _) = await notes.SignInAsync("local-read-only");

        Assert.Equal("notes.example.test", callback.Host);
        Assert.Equal("access_denied", QueryHelpers.ParseQuery(callback.Query)["error"].ToString());
    }

    /// <summary>
    /// Removing a grant, or disabling the user, stops their refreshes.
    /// </summary>
    [Fact]
    public async Task RefreshChecksAccessAgain()
    {
        await using HubFactory factory = new();
        using HttpClient browser = TestAppClient.CreateBrowser(factory);
        using TestAppClient finance = new(factory, "finance", HubFactory.FinanceUrl, browser);
        using HttpClient otherBrowser = TestAppClient.CreateBrowser(factory);
        using TestAppClient otherFinance = new(factory, "finance", HubFactory.FinanceUrl, otherBrowser);
        TokenResult standard = await finance.SignInForTokensAsync("local-standard");
        TokenResult readOnly = await otherFinance.SignInForTokensAsync("local-read-only");

        await AdministerAsync(factory, (service, administrator, users, now) =>
        {
            Assert.True(service.TryRemoveGrant(administrator, users.GetByGoogleSubject("local-standard")!, "finance", now, out _));
            Assert.True(service.TryDisable(administrator, users.GetByGoogleSubject("local-read-only")!, now, out _));
        });

        Assert.Equal("invalid_grant", (await finance.RefreshAsync(standard.RefreshToken)).Error);
        Assert.Equal("invalid_grant", (await otherFinance.RefreshAsync(readOnly.RefreshToken)).Error);
    }

    /// <summary>
    /// A sign-in ends seven days after it began, however often it was refreshed.
    /// </summary>
    [Fact]
    public async Task SignInEndsAfterSevenDays()
    {
        await using HubFactory factory = new();
        using HttpClient browser = TestAppClient.CreateBrowser(factory);
        using TestAppClient finance = new(factory, "finance", HubFactory.FinanceUrl, browser);
        TokenResult tokens = await finance.SignInForTokensAsync("local-standard");
        factory.Clock.Advance(TimeSpan.FromDays(6));
        tokens = await finance.RefreshAsync(tokens.RefreshToken);
        Assert.Equal(HttpStatusCode.OK, tokens.Status);

        factory.Clock.Advance(TimeSpan.FromDays(1));

        Assert.Equal("invalid_grant", (await finance.RefreshAsync(tokens.RefreshToken)).Error);
        (Uri location, _) = await finance.AuthorizeAsync();
        Assert.Equal(HubAuthenticationDefaults.DevelopmentPath, location.AbsolutePath);
    }

    /// <summary>
    /// Reusing a refresh token after the leeway revokes the whole sign-in, including the newer refresh token.
    /// </summary>
    [Fact]
    public async Task ReusedRefreshTokenRevokesTheSignIn()
    {
        await using HubFactory factory = new();
        using HttpClient browser = TestAppClient.CreateBrowser(factory);
        using TestAppClient finance = new(factory, "finance", HubFactory.FinanceUrl, browser);
        TokenResult first = await finance.SignInForTokensAsync("local-standard");
        TokenResult second = await finance.RefreshAsync(first.RefreshToken);
        Assert.Equal(HttpStatusCode.OK, (await finance.RefreshAsync(first.RefreshToken)).Status);

        factory.Clock.Advance(HubAuthenticationDefaults.RefreshTokenReuseLeeway + TimeSpan.FromSeconds(1));

        Assert.Equal("invalid_grant", (await finance.RefreshAsync(first.RefreshToken)).Error);
        Assert.Equal("invalid_grant", (await finance.RefreshAsync(second.RefreshToken)).Error);
    }

    /// <summary>
    /// A second app signs in without the sign-in page, and signing out ends the sign-in for both.
    /// </summary>
    [Fact]
    public async Task SignOutEndsEveryApp()
    {
        await using HubFactory factory = new();
        using HttpClient browser = TestAppClient.CreateBrowser(factory);
        using TestAppClient finance = new(factory, "finance", HubFactory.FinanceUrl, browser);
        using TestAppClient notes = new(factory, "notes", "https://notes.example.test/", browser);
        TokenResult financeTokens = await finance.SignInForTokensAsync("local-standard");
        (Uri location, _) = await notes.AuthorizeAsync();
        Assert.Equal("notes.example.test", location.Host);
        TokenResult notesTokens = await notes.SignInForTokensAsync("local-standard");

        await finance.SignOutAsync();

        Assert.Equal("invalid_grant", (await finance.RefreshAsync(financeTokens.RefreshToken)).Error);
        Assert.Equal("invalid_grant", (await notes.RefreshAsync(notesTokens.RefreshToken)).Error);
        (location, _) = await notes.AuthorizeAsync();
        Assert.Equal(HubAuthenticationDefaults.DevelopmentPath, location.AbsolutePath);
    }

    /// <summary>
    /// The development page lists the identities, and an unknown identity is refused.
    /// </summary>
    [Fact]
    public async Task DevelopmentPageListsIdentities()
    {
        await using HubFactory factory = new();
        using HttpClient browser = TestAppClient.CreateBrowser(factory);

        string page = await browser.GetStringAsync(new Uri(HubAuthenticationDefaults.DevelopmentPath + "?returnUrl=/", UriKind.Relative));
        Assert.All(DevelopmentUsers.Identities, identity => Assert.Contains(identity.DisplayName, page, StringComparison.Ordinal));

        using FormUrlEncodedContent unknown = new(new Dictionary<string, string> { ["subject"] = "nobody", ["returnUrl"] = "/" });
        using HttpResponseMessage refused = await browser.PostAsync(new Uri(HubAuthenticationDefaults.DevelopmentPath, UriKind.Relative), unknown);
        Assert.Equal(HubAuthenticationDefaults.RefusedPath, refused.Headers.Location?.OriginalString);
        Assert.Contains("can't sign in", await browser.GetStringAsync(new Uri(HubAuthenticationDefaults.RefusedPath, UriKind.Relative)), StringComparison.Ordinal);

        using FormUrlEncodedContent offSite = new(new Dictionary<string, string> { ["subject"] = "local-standard", ["returnUrl"] = "//evil.example" });
        using HttpResponseMessage redirected = await browser.PostAsync(new Uri(HubAuthenticationDefaults.DevelopmentPath, UriKind.Relative), offSite);
        Assert.Equal("/", redirected.Headers.Location?.OriginalString);
    }

    private static async Task<TokenValidationResult> ValidateAsync(HubFactory factory, string? token)
    {
        using HttpClient client = factory.CreateClient();
        ConfigurationManager<OpenIdConnectConfiguration> metadata = new(
            "http://localhost/.well-known/openid-configuration",
            new OpenIdConnectConfigurationRetriever(),
            new HttpDocumentRetriever(client) { RequireHttps = false });
        OpenIdConnectConfiguration configuration = await metadata.GetConfigurationAsync(CancellationToken.None);
        return await new JsonWebTokenHandler().ValidateTokenAsync(token, new TokenValidationParameters
        {
            ValidIssuer = "http://localhost/",
            ValidAudience = "finance",
            IssuerSigningKeys = configuration.SigningKeys,
        });
    }

    private static async Task<Guid> GetUserIdAsync(HubFactory factory, string subject)
    {
        Guid id = Guid.Empty;
        await factory.WithScopeAsync(services =>
        {
            id = services.GetRequiredService<IUserRepository>().GetByGoogleSubject(subject)!.Id;
            return Task.CompletedTask;
        });
        return id;
    }

    private static Task AdministerAsync(HubFactory factory, Action<UserManagementService, User, IUserRepository, DateTime> change) =>
        factory.WithScopeAsync(async services =>
        {
            IUserRepository users = services.GetRequiredService<IUserRepository>();
            change(
                services.GetRequiredService<UserManagementService>(),
                users.GetByGoogleSubject("local-developer")!,
                users,
                factory.Clock.GetUtcNow().UtcDateTime);
            _ = await services.GetRequiredService<Data.DatabaseContext>().SaveChangesAsync();
        });
}
