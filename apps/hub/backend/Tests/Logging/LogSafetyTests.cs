using System.Net;
using System.Net.Http.Headers;

namespace Tests.Logging;

/// <summary>
/// Tests that no secret reaches the logs.
/// </summary>
public sealed class LogSafetyTests
{
    /// <summary>
    /// A whole sign-in, with every log level captured, writes no token, code, verifier, cookie, or client secret.
    /// </summary>
    [Fact]
    public async Task NoSecretReachesTheLogs()
    {
        await using HubFactory factory = new();
        using HttpClient browser = TestAppClient.CreateBrowser(factory);
        using TestAppClient finance = new(factory, "finance", HubFactory.FinanceUrl, browser);
        using TestAppClient launcher = new(factory, Rest.Apps.ClientRegistration.LauncherClientId, HubFactory.LauncherUrl, browser);

        TokenResult tokens = await finance.SignInForTokensAsync("local-developer");
        TokenResult refreshed = await finance.RefreshAsync(tokens.RefreshToken);
        TokenResult launcherTokens = await launcher.SignInForTokensAsync("local-developer");
        using HttpClient api = factory.CreateClient();
        foreach (string? accessToken in new[] { launcherTokens.AccessToken, tokens.AccessToken, "not-a-real-token" })
        {
            using HttpRequestMessage request = new(HttpMethod.Get, new Uri("/users", UriKind.Relative));
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
            using HttpResponseMessage response = await api.SendAsync(request);
            Assert.NotEqual(HttpStatusCode.InternalServerError, response.StatusCode);
        }
        factory.Clock.Advance(Rest.Authentication.HubAuthenticationDefaults.RefreshTokenReuseLeeway + TimeSpan.FromSeconds(1));
        TokenResult reused = await finance.RefreshAsync(tokens.RefreshToken);
        Assert.NotEqual(HttpStatusCode.OK, reused.Status);
        await finance.SignOutAsync();

        string[] secrets =
        [
            tokens.AccessToken!, tokens.RefreshToken!, tokens.IdentityToken!,
            refreshed.AccessToken!, refreshed.RefreshToken!,
            launcherTokens.AccessToken!, launcherTokens.RefreshToken!,
            finance.LastExchange!.Value.Code, finance.LastExchange.Value.Verifier,
            launcher.LastExchange!.Value.Code,
            finance.SessionCookie!,
            HubFactory.ClientSecret,
        ];
        IReadOnlyCollection<string> logs = factory.Logs.Messages;
        Assert.Contains(logs, message => message.Contains("connect/token", StringComparison.Ordinal));
        Assert.All(secrets, secret =>
        {
            Assert.False(string.IsNullOrEmpty(secret));
            Assert.Equal([], logs.Where(message => message.Contains(secret, StringComparison.Ordinal)));
        });
    }
}
