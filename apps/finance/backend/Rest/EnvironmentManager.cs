namespace Rest;

/// <summary>
/// The environment variables the Rest assembly needs, read from configuration and registered as a service.
/// </summary>
public sealed class EnvironmentManager(IConfiguration configuration)
{
    /// <summary>
    /// Environment variable that stores the environment type that is running
    /// </summary>
    public string EnvironmentType { get; } = Data.EnvironmentManager.Require(configuration, "ASPNETCORE_ENVIRONMENT");

    /// <summary>
    /// Environment variable that stores the port that the backend should run on
    /// </summary>
    public string Port { get; } = Data.EnvironmentManager.Require(configuration, "ASPNETCORE_HTTP_PORTS");

    /// <summary>
    /// Environment variable that stores the origin that frontend requests will come from
    /// </summary>
    public string FrontendOrigin { get; } = Data.EnvironmentManager.Require(configuration, "FRONTEND_ORIGIN");

    /// <summary>
    /// Environment variable that stores the directory where logs should be written
    /// </summary>
    public string LogDirectory { get; } = Data.EnvironmentManager.Require(configuration, "LOG_DIRECTORY");

    /// <summary>
    /// Returns true if the API should actually be run, false otherwise.
    /// </summary>
    /// <remarks>
    /// The REST API project is launched by various design-time tools (like MSBuild) to generate OpenAPI specs and other tasks.
    /// However, we don't want the API to actually start up in those cases since we don't have the full environment defined.
    /// </remarks>
    public static bool ShouldLaunchAPI() =>
        Environment.GetEnvironmentVariable("MSBuildSDKsPath") is null &&
        !string.Equals(Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT"), "Testing", StringComparison.Ordinal);
}
