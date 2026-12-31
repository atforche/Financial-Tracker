using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.IdentityModel.Tokens;

namespace Tests.Support;

/// <summary>
/// Plays the part of one app's frontend: signs in through the identity service in a browser that keeps cookies, and
/// exchanges and refreshes tokens over a back channel.
/// </summary>
internal sealed class TestAppClient : IDisposable
{
    private readonly HttpClient _backChannel;
    private readonly string _appId;
    private readonly Uri _callback;

    /// <summary>
    /// Constructs a client for an app, sharing a browser with other apps' clients when one is given.
    /// </summary>
    public TestAppClient(HubFactory factory, string appId, string appUrl, HttpClient browser)
    {
        ArgumentNullException.ThrowIfNull(factory);
        _appId = appId;
        _callback = new Uri(new Uri(appUrl), Rest.Apps.ClientRegistration.CallbackPath);
        Browser = browser;
        _backChannel = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
    }

    /// <summary>
    /// The browser, which keeps the identity service's session cookie.
    /// </summary>
    public HttpClient Browser { get; }

    /// <summary>
    /// The session cookie the identity service set at the last development sign-in.
    /// </summary>
    public string? SessionCookie { get; private set; }

    /// <summary>
    /// The authorization code and PKCE verifier of the last code exchange.
    /// </summary>
    public (string Code, string Verifier)? LastExchange { get; private set; }

    /// <summary>
    /// Creates a browser for one or more app clients to share.
    /// </summary>
    public static HttpClient CreateBrowser(HubFactory factory)
    {
        ArgumentNullException.ThrowIfNull(factory);
        return factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });
    }

    /// <summary>
    /// Starts a sign-in to the app, and returns where the identity service sends the browser.
    /// </summary>
    public async Task<(Uri Location, string Verifier)> AuthorizeAsync()
    {
        string verifier = Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(32));
        string challenge = Base64UrlEncoder.Encode(SHA256.HashData(Encoding.ASCII.GetBytes(verifier)));
        string url = QueryHelpers.AddQueryString("/connect/authorize", new Dictionary<string, string?>
        {
            ["client_id"] = _appId,
            ["response_type"] = "code",
            ["redirect_uri"] = _callback.ToString(),
            ["scope"] = $"openid profile email offline_access {_appId}",
            ["state"] = "test-state",
            ["code_challenge"] = challenge,
            ["code_challenge_method"] = "S256",
        });
        return (await GetRedirectAsync(new Uri(url, UriKind.Relative)), verifier);
    }

    /// <summary>
    /// Picks a development identity on the development sign-in page, and returns where the browser goes next.
    /// </summary>
    public async Task<Uri> ChooseIdentityAsync(Uri signInPage, string subject)
    {
        ArgumentNullException.ThrowIfNull(signInPage);
        string returnUrl = QueryHelpers.ParseQuery(signInPage.Query)["ReturnUrl"].ToString();
        using FormUrlEncodedContent form = new(new Dictionary<string, string> { ["subject"] = subject, ["returnUrl"] = returnUrl });
        using HttpResponseMessage response = await Browser.PostAsync(new Uri("/development/sign-in", UriKind.Relative), form);
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        SessionCookie = response.Headers.TryGetValues("Set-Cookie", out IEnumerable<string>? cookies)
            ? cookies.Select(cookie => cookie.Split(';')[0].Split('=', 2)[1]).FirstOrDefault()
            : null;
        return response.Headers.Location!;
    }

    /// <summary>
    /// Signs in as a development identity, signing in to the identity service only if the browser has no session, and
    /// returns the app's redirect from the identity service.
    /// </summary>
    public async Task<(Uri Callback, string Verifier)> SignInAsync(string subject)
    {
        (Uri location, string verifier) = await AuthorizeAsync();
        if (location.AbsolutePath == "/development/sign-in")
        {
            location = await GetRedirectAsync(await ChooseIdentityAsync(location, subject));
        }
        return (location, verifier);
    }

    /// <summary>
    /// Signs in as a development identity and exchanges the code for tokens.
    /// </summary>
    public async Task<TokenResult> SignInForTokensAsync(string subject)
    {
        (Uri callback, string verifier) = await SignInAsync(subject);
        string code = QueryHelpers.ParseQuery(callback.Query)["code"].ToString();
        Assert.NotEmpty(code);
        LastExchange = (code, verifier);
        return await RequestTokensAsync(new Dictionary<string, string>
        {
            ["grant_type"] = "authorization_code",
            ["code"] = code,
            ["redirect_uri"] = _callback.ToString(),
            ["code_verifier"] = verifier,
        });
    }

    /// <summary>
    /// Refreshes tokens.
    /// </summary>
    public Task<TokenResult> RefreshAsync(string? refreshToken) => RequestTokensAsync(new Dictionary<string, string>
    {
        ["grant_type"] = "refresh_token",
        ["refresh_token"] = refreshToken ?? "",
    });

    /// <summary>
    /// Signs out through the end-session endpoint.
    /// </summary>
    public async Task SignOutAsync()
    {
        using HttpResponseMessage response = await Browser.GetAsync(new Uri("/connect/endsession", UriKind.Relative));
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
    }

    /// <inheritdoc/>
    public void Dispose() => _backChannel.Dispose();

    private async Task<Uri> GetRedirectAsync(Uri url)
    {
        using HttpResponseMessage response = await Browser.GetAsync(url);
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Uri location = response.Headers.Location!;
        return location.IsAbsoluteUri ? location : new Uri(Browser.BaseAddress!, location);
    }

    private async Task<TokenResult> RequestTokensAsync(Dictionary<string, string> parameters)
    {
        parameters["client_id"] = _appId;
        parameters["client_secret"] = HubFactory.ClientSecret;
        using FormUrlEncodedContent form = new(parameters);
        using HttpResponseMessage response = await _backChannel.PostAsync(new Uri("/connect/token", UriKind.Relative), form);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return new TokenResult(response.StatusCode, Read("access_token"), Read("refresh_token"), Read("id_token"), Read("error"));

        string? Read(string name) => body.RootElement.TryGetProperty(name, out JsonElement value) ? value.GetString() : null;
    }
}
