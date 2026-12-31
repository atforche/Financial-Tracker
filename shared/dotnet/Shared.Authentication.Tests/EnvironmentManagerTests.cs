using Microsoft.Extensions.Configuration;

namespace Shared.Authentication.Tests;

/// <summary>
/// Tests where the app finds the hub.
/// </summary>
public sealed class EnvironmentManagerTests
{
    /// <summary>
    /// The discovery document is below the issuer unless an internal address is given.
    /// </summary>
    [Fact]
    public void FindsTheDiscoveryDocument()
    {
        Assert.Equal(
            new Uri("https://auth.example.test/.well-known/openid-configuration"),
            Create(("HUB_ISSUER", "https://auth.example.test/")).MetadataAddress);
        Assert.Equal(
            new Uri("http://hub:8080/.well-known/openid-configuration"),
            Create(
                ("HUB_ISSUER", "https://auth.example.test/"),
                ("HUB_METADATA_ADDRESS", "http://hub:8080/.well-known/openid-configuration")).MetadataAddress);
    }

    /// <summary>
    /// A missing issuer is named in the error.
    /// </summary>
    [Fact]
    public void ExplainsAMissingIssuer()
    {
        InvalidOperationException error = Assert.Throws<InvalidOperationException>(() => Create().Issuer);
        Assert.Contains("HUB_ISSUER", error.Message, StringComparison.Ordinal);
    }

    /// <summary>
    /// Creates an environment manager over the given settings.
    /// </summary>
    private static EnvironmentManager Create(params (string Name, string Value)[] settings) =>
        new(new ConfigurationBuilder()
            .AddInMemoryCollection(settings.Select(setting =>
                new KeyValuePair<string, string?>(setting.Name, setting.Value)))
            .Build());
}
