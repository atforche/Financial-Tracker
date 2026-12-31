using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using Microsoft.IdentityModel.Tokens;

namespace Shared.Authentication.Tests;

/// <summary>
/// Tests that the app admits only the hub's access tokens for it, and by role.
/// </summary>
public sealed class AccessTokenTests
{
    /// <summary>
    /// A valid token admits its user, who is read from its claims.
    /// </summary>
    [Fact]
    public async Task AdmitsTheHubsTokenForThisApp()
    {
        await using TestHost host = await TestHost.StartAsync();

        using HttpResponseMessage response = await Send(host, "probe/write", host.CreateToken());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        HubUser? user = await response.Content.ReadFromJsonAsync<HubUser>();
        Assert.NotNull(user);
        Assert.Equal(Guid.Parse("6f1e2a5c-0d4b-4c1e-9a77-2b8f3c9d1e01"), user.Id);
        Assert.Equal("standard", user.Role);
        Assert.Equal("Test user", user.Name);
        Assert.Equal("test@example.test", user.Email);
    }

    /// <summary>
    /// A role the policy does not name is refused, and one it names is admitted.
    /// </summary>
    [Fact]
    public async Task AdmitsByRole()
    {
        await using TestHost host = await TestHost.StartAsync();
        string readOnly = host.CreateToken(role: "read-only");

        using HttpResponseMessage read = await Send(host, "probe/read", readOnly);
        using HttpResponseMessage write = await Send(host, "probe/write", readOnly);
        using HttpResponseMessage unknown = await Send(host, "probe/read", host.CreateToken(role: "administrator"));

        Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, write.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, unknown.StatusCode);
    }

    /// <summary>
    /// A token for another app, from another issuer, of another type, expired, or not signed by the hub is refused.
    /// </summary>
    [Fact]
    public async Task RefusesEveryOtherToken()
    {
        await using TestHost host = await TestHost.StartAsync();
        using var otherRsa = RSA.Create(2048);
        RsaSecurityKey otherKey = new(otherRsa) { KeyId = "hub-key" };

        string[] tokens =
        [
            host.CreateToken(audience: "hub"),
            host.CreateToken(issuer: "https://other.example.test/"),
            host.CreateToken(tokenType: "JWT"),
            host.CreateToken(expires: DateTime.UtcNow.AddMinutes(-5)),
            host.CreateToken(key: otherKey),
        ];
        foreach (string token in tokens)
        {
            using HttpResponseMessage response = await Send(host, "probe/read", token);
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }
        using HttpResponseMessage missing = await Send(host, "probe/read", null);
        Assert.Equal(HttpStatusCode.Unauthorized, missing.StatusCode);
    }

    /// <summary>
    /// Sends a request with an optional bearer token.
    /// </summary>
    private static async Task<HttpResponseMessage> Send(TestHost host, string path, string? token)
    {
        using HttpRequestMessage request = new(HttpMethod.Get, new Uri(path, UriKind.Relative));
        if (token != null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }
        return await host.Client.SendAsync(request);
    }
}
