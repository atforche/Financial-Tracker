using OpenIddict.Abstractions;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Rest.Apps;

/// <summary>
/// Registers each configured app, and the launcher, as an OpenID Connect client when the service starts.
/// </summary>
public sealed partial class ClientRegistration(
    IServiceScopeFactory scopeFactory,
    ClientList clients,
    ILogger<ClientRegistration> logger) : IHostedService
{
    /// <summary>
    /// Path of the sign-in callback that the shared sign-in package serves in every app.
    /// </summary>
    public const string CallbackPath = "api/auth/callback/hub";

    /// <summary>
    /// Client identifier, audience, and scope of the launcher.
    /// </summary>
    public const string LauncherClientId = "hub";

    /// <inheritdoc/>
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        await using AsyncServiceScope scope = scopeFactory.CreateAsyncScope();
        IOpenIddictApplicationManager manager = scope.ServiceProvider.GetRequiredService<IOpenIddictApplicationManager>();
        foreach ((string appId, AppSettings settings) in clients.Clients)
        {
            if (settings.Url == null || string.IsNullOrEmpty(settings.ClientSecret))
            {
                LogUnconfiguredApp(logger, appId);
                continue;
            }

            OpenIddictApplicationDescriptor descriptor = Describe(appId, settings.Url, settings.ClientSecret);
            object? application = await manager.FindByClientIdAsync(appId, cancellationToken);
            if (application == null)
            {
                _ = await manager.CreateAsync(descriptor, cancellationToken);
            }
            else
            {
                await manager.UpdateAsync(application, descriptor, cancellationToken);
            }
        }
    }

    /// <inheritdoc/>
    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    /// <summary>
    /// Logs that an app cannot sign in because its deployment settings are missing.
    /// </summary>
    [LoggerMessage(Level = LogLevel.Warning, Message = "App {AppId} has no URL or client secret, so it cannot sign in")]
    private static partial void LogUnconfiguredApp(ILogger logger, string appId);

    /// <summary>
    /// Describes the client for one app: the code flow with PKCE, refresh tokens, and the app's own scope.
    /// </summary>
    private static OpenIddictApplicationDescriptor Describe(string appId, Uri url, string clientSecret)
    {
        OpenIddictApplicationDescriptor descriptor = new()
        {
            ClientId = appId,
            ClientSecret = clientSecret,
            ClientType = ClientTypes.Confidential,
            ConsentType = ConsentTypes.Implicit,
            DisplayName = appId,
        };
        _ = descriptor.RedirectUris.Add(new Uri(url, CallbackPath));
        _ = descriptor.PostLogoutRedirectUris.Add(url);
        foreach (string permission in (string[])[
            Permissions.Endpoints.Authorization,
            Permissions.Endpoints.Token,
            Permissions.Endpoints.EndSession,
            Permissions.Endpoints.Revocation,
            Permissions.GrantTypes.AuthorizationCode,
            Permissions.GrantTypes.RefreshToken,
            Permissions.ResponseTypes.Code,
            Permissions.Scopes.Email,
            Permissions.Scopes.Profile,
            Permissions.Prefixes.Scope + Scopes.OfflineAccess,
            Permissions.Prefixes.Scope + appId,
        ])
        {
            _ = descriptor.Permissions.Add(permission);
        }
        _ = descriptor.Requirements.Add(Requirements.Features.ProofKeyForCodeExchange);
        return descriptor;
    }
}
