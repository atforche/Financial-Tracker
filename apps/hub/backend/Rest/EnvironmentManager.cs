namespace Rest;

/// <summary>
/// The environment variables the Rest assembly needs.
/// </summary>
/// <remarks>
/// Unlike the Financial Tracker's, this is read from configuration and registered as a service, because tests host
/// several instances of the identity service side by side, each with its own settings.
/// </remarks>
public sealed class EnvironmentManager(IConfiguration configuration)
{
    /// <summary>
    /// Whether sign-in offers the development identities instead of Google (<c>AUTH_MODE=development</c>).
    /// </summary>
    public bool UsesDevelopmentAuthentication { get; } = ReadAuthenticationMode(configuration);

    /// <summary>
    /// Public address of the identity service, the issuer of every token.
    /// </summary>
    public Uri Issuer { get; } = new(Data.EnvironmentManager.Require(configuration, "HUB_ISSUER"));

    /// <summary>
    /// Folder holding the signing and encryption keys.
    /// </summary>
    public string KeysDirectory { get; } = Data.EnvironmentManager.Require(configuration, "KEYS_DIRECTORY");

    /// <summary>
    /// Google OAuth client identifier, when signing in with Google.
    /// </summary>
    public string? GoogleClientId { get; } = configuration["GOOGLE_CLIENT_ID"];

    /// <summary>
    /// Google OAuth client secret, when signing in with Google.
    /// </summary>
    public string? GoogleClientSecret { get; } = configuration["GOOGLE_CLIENT_SECRET"];

    /// <summary>
    /// Folder where logs are written.
    /// </summary>
    public string? LogDirectory { get; } = configuration["LOG_DIRECTORY"];

    /// <summary>
    /// Returns true if the service should actually run, false when a design-time tool or the tests start it.
    /// </summary>
    public static bool ShouldLaunchAPI() =>
        Environment.GetEnvironmentVariable("MSBuildSDKsPath") is null &&
        !string.Equals(Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT"), "Testing", StringComparison.Ordinal);

    /// <summary>
    /// Reads <c>AUTH_MODE</c>, which must be <c>development</c> or <c>google</c>.
    /// </summary>
    private static bool ReadAuthenticationMode(IConfiguration configuration) =>
        Data.EnvironmentManager.Require(configuration, "AUTH_MODE") switch
        {
            "development" => true,
            "google" => false,
            _ => throw new InvalidOperationException("AUTH_MODE must be either 'development' or 'google'."),
        };
}
