namespace Rest.SignIn;

/// <summary>
/// Deployment settings for signing in.
/// </summary>
/// <param name="Issuer">Public address of the identity service, the issuer of every token.</param>
/// <param name="KeysDirectory">Folder holding the signing and encryption keys.</param>
/// <param name="IsDevelopment">Whether sign-in offers the development identities instead of Google.</param>
/// <param name="GoogleClientId">Google OAuth client identifier, when signing in with Google.</param>
/// <param name="GoogleClientSecret">Google OAuth client secret, when signing in with Google.</param>
public sealed record SignInSettings(
    Uri Issuer,
    string KeysDirectory,
    bool IsDevelopment,
    string? GoogleClientId,
    string? GoogleClientSecret)
{
    /// <summary>
    /// Reads the settings from configuration.
    /// </summary>
    public static SignInSettings Read(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        string mode = Require(configuration, "AUTH_MODE");
        bool isDevelopment = mode switch
        {
            "development" => true,
            "google" => false,
            _ => throw new InvalidOperationException("AUTH_MODE must be 'development' or 'google'."),
        };
        return new SignInSettings(
            new Uri(Require(configuration, "HUB_ISSUER")),
            Require(configuration, "KEYS_DIRECTORY"),
            isDevelopment,
            isDevelopment ? null : Require(configuration, "GOOGLE_CLIENT_ID"),
            isDevelopment ? null : Require(configuration, "GOOGLE_CLIENT_SECRET"));
    }

    private static string Require(IConfiguration configuration, string name) =>
        configuration[name] is { Length: > 0 } value
            ? value
            : throw new InvalidOperationException($"Environment variable '{name}' is not set.");
}
