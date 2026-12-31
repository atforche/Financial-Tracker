using Microsoft.Extensions.Configuration;

namespace Data;

/// <summary>
/// The environment variables the Data assembly needs.
/// </summary>
/// <remarks>
/// Unlike the Financial Tracker's, this is read from configuration and registered as a service, because tests host
/// several instances of the identity service side by side, each with its own database.
/// </remarks>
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
