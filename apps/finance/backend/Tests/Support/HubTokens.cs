using System.Security.Claims;
using System.Security.Cryptography;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Shared.Authentication;

namespace Tests.Support;

/// <summary>
/// Issues access tokens like the hub's, signed with a test key that the test application trusts in place of the
/// hub's published keys.
/// </summary>
internal sealed class HubTokens : IDisposable
{
    /// <summary>
    /// The hub's issuer in the tests.
    /// </summary>
    internal const string Issuer = "https://auth.example.test/";

    /// <summary>
    /// The id of the default test user.
    /// </summary>
    internal static readonly Guid TestUserId = Guid.Parse("4b7e2d1a-8c3f-4e5a-9b6d-0f1e2a3b4c5d");

    private readonly RSA _rsa = RSA.Create(2048);

    /// <summary>
    /// Gets the hub's configuration as the tests describe it: its issuer and the test key.
    /// </summary>
    internal OpenIdConnectConfiguration Configuration
    {
        get
        {
            OpenIdConnectConfiguration configuration = new() { Issuer = Issuer };
            configuration.SigningKeys.Add(Key);
            return configuration;
        }
    }

    private RsaSecurityKey Key => new(_rsa) { KeyId = "test-signing-key" };

    /// <summary>
    /// Returns an access token for the Financial Tracker.
    /// </summary>
    /// <param name="role">The user's role in the Financial Tracker.</param>
    /// <param name="userId">The user's id at the hub, or the default test user's.</param>
    /// <param name="audience">The app the token is for.</param>
    internal string Create(string role = "standard", Guid? userId = null, string audience = "finance") =>
        new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            TokenType = "at+jwt",
            Issuer = Issuer,
            Audience = audience,
            Expires = DateTime.UtcNow.AddMinutes(10),
            Subject = new ClaimsIdentity([
                new Claim(HubClaimTypes.Subject, (userId ?? TestUserId).ToString()),
                new Claim(HubClaimTypes.Role, role),
                new Claim(HubClaimTypes.Name, "Test user"),
                new Claim(HubClaimTypes.Email, "test-user@example.test"),
            ]),
            SigningCredentials = new SigningCredentials(Key, SecurityAlgorithms.RsaSha256),
        });

    /// <inheritdoc/>
    public void Dispose() => _rsa.Dispose();
}
