using System.Security.Claims;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace Shared.Authentication.Tests;

/// <summary>
/// An app that checks the hub's tokens, with a test signing key in place of the hub's published keys.
/// </summary>
internal sealed class TestHost : IAsyncDisposable
{
    /// <summary>
    /// Policy admitting every role of the test app.
    /// </summary>
    internal const string ReaderPolicy = "reader";

    /// <summary>
    /// Policy admitting only the role that may write.
    /// </summary>
    internal const string WriterPolicy = "writer";

    /// <summary>
    /// The hub's issuer in the tests.
    /// </summary>
    internal const string Issuer = "https://auth.example.test/";

    /// <summary>
    /// The test app's id, the audience of its tokens.
    /// </summary>
    internal const string AppId = "finance";

    private readonly WebApplication _application;
    private readonly RsaSecurityKey _key;

    private TestHost(WebApplication application, RsaSecurityKey key)
    {
        _application = application;
        _key = key;
    }

    /// <summary>
    /// Gets a client for the running app.
    /// </summary>
    internal HttpClient Client => _application.GetTestClient();

    /// <summary>
    /// Starts the app, checking tokens against a test key instead of the hub's discovery document.
    /// </summary>
    internal static async Task<TestHost> StartAsync()
    {
        // The key's RSA instance belongs to the host, which disposes it.
#pragma warning disable CA2000
        RsaSecurityKey key = new(RSA.Create(2048)) { KeyId = "hub-key" };
#pragma warning restore CA2000
        OpenIdConnectConfiguration hubConfiguration = new() { Issuer = Issuer };
        hubConfiguration.SigningKeys.Add(key);

        WebApplicationBuilder builder = WebApplication.CreateBuilder();
        _ = builder.WebHost.UseTestServer();
        builder.Configuration["HUB_ISSUER"] = Issuer;
        ServiceManager.Register(builder.Services, AppId);
        _ = builder.Services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options =>
            options.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(hubConfiguration));
        _ = builder.Services.AddAuthorization(options =>
        {
            HubAuthorizationPolicies.AddRolePolicy(options, ReaderPolicy, "standard", "read-only");
            HubAuthorizationPolicies.AddRolePolicy(options, WriterPolicy, "standard");
        });
        _ = builder.Services.AddControllers().AddApplicationPart(typeof(ProbeController).Assembly);

        WebApplication application = builder.Build();
        _ = application.UseAuthentication();
        _ = application.UseAuthorization();
        _ = application.MapControllers();
        await application.StartAsync();
        return new TestHost(application, key);
    }

    /// <summary>
    /// Returns an access token like the hub's, changed as a test needs.
    /// </summary>
    internal string CreateToken(
        string role = "standard",
        string audience = AppId,
        string issuer = Issuer,
        string tokenType = "at+jwt",
        DateTime? expires = null,
        SecurityKey? key = null) =>
        new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            TokenType = tokenType,
            Issuer = issuer,
            Audience = audience,
            Expires = expires ?? DateTime.UtcNow.AddMinutes(10),
            NotBefore = (expires ?? DateTime.UtcNow.AddMinutes(10)).AddMinutes(-20),
            IssuedAt = (expires ?? DateTime.UtcNow.AddMinutes(10)).AddMinutes(-20),
            Subject = new ClaimsIdentity([
                new Claim(HubClaimTypes.Subject, "6f1e2a5c-0d4b-4c1e-9a77-2b8f3c9d1e01"),
                new Claim(HubClaimTypes.Role, role),
                new Claim(HubClaimTypes.Name, "Test user"),
                new Claim(HubClaimTypes.Email, "test@example.test"),
            ]),
            SigningCredentials = new SigningCredentials(key ?? _key, SecurityAlgorithms.RsaSha256),
        });

    /// <inheritdoc/>
    public async ValueTask DisposeAsync()
    {
        await _application.DisposeAsync();
        _key.Rsa.Dispose();
    }
}
