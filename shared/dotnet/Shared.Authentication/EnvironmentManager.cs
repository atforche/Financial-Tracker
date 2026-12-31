using Microsoft.Extensions.Configuration;

namespace Shared.Authentication;

/// <summary>
/// Reads the environment variables that say where the hub is.
/// </summary>
public sealed class EnvironmentManager(IConfiguration configuration)
{
    /// <summary>
    /// Gets the hub's public issuer URL, which every token must carry.
    /// </summary>
    public Uri Issuer => new(Require("HUB_ISSUER"));

    /// <summary>
    /// Gets the address of the hub's discovery document. Inside the Docker network this is the hub's internal address;
    /// otherwise it is below the issuer.
    /// </summary>
    public Uri MetadataAddress
    {
        get
        {
            string? address = configuration["HUB_METADATA_ADDRESS"];
            return string.IsNullOrWhiteSpace(address)
                ? new Uri(Issuer, ".well-known/openid-configuration")
                : new Uri(address);
        }
    }

    /// <summary>
    /// Returns a required setting, or explains which one is missing.
    /// </summary>
    private string Require(string name)
    {
        string? value = configuration[name];
        return string.IsNullOrWhiteSpace(value)
            ? throw new InvalidOperationException($"{name} must be configured to check the hub's tokens.")
            : value;
    }
}
