using Microsoft.Extensions.Configuration;

namespace Data;

/// <summary>
/// The environment variables the Data assembly needs, read from configuration and registered as a service.
/// </summary>
public sealed class EnvironmentManager(IConfiguration configuration)
{
    /// <summary>
    /// Path to the database file.
    /// </summary>
    public string DatabasePath { get; } = Require(configuration, "DATABASE_PATH");

    /// <summary>
    /// Gets a required configuration value.
    /// </summary>
    public static string Require(IConfiguration configuration, string name)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        return configuration[name] is { Length: > 0 } value
            ? value
            : throw new InvalidOperationException($"Environment variable '{name}' is not set.");
    }
}
