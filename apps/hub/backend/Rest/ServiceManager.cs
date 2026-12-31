using Domain.Apps;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using OpenIddict.Validation.AspNetCore;
using Rest.Apps;
using Rest.Authentication;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Rest;

/// <summary>
/// Registers the services of the Rest assembly.
/// </summary>
public static class ServiceManager
{
    /// <summary>
    /// Registers the app list, sign-in, the OpenIddict server, and the API's authorization in a service collection.
    /// </summary>
    /// <param name="serviceCollection">Service collection.</param>
    /// <param name="configuration">Configuration holding the app list.</param>
    /// <param name="environmentManager">The validated environment.</param>
    public static void Register(
        IServiceCollection serviceCollection,
        IConfiguration configuration,
        EnvironmentManager environmentManager)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        ArgumentNullException.ThrowIfNull(environmentManager);
        Dictionary<string, AppSettings> apps = configuration.GetSection("Apps").Get<Dictionary<string, AppSettings>>()
            ?? throw new InvalidOperationException("No apps are configured.");
        AppSettings launcher = configuration.GetSection("Launcher").Get<AppSettings>() ?? new AppSettings();
        ConfiguredAppCatalog appCatalog = new(apps);

        _ = serviceCollection.AddSingleton(environmentManager);
        _ = serviceCollection.AddSingleton<IAppCatalog>(appCatalog);
        _ = serviceCollection.AddSingleton(new ClientList(
            new Dictionary<string, AppSettings>(apps) { [ClientRegistration.LauncherClientId] = launcher }));
        _ = serviceCollection.AddSingleton(TimeProvider.System);
        _ = serviceCollection.AddHostedService<ClientRegistration>();
        _ = serviceCollection.AddScoped<IdentityResolver>();
        _ = serviceCollection.AddScoped<ICurrentUserAccessor, CurrentUserAccessor>();
        _ = serviceCollection.AddScoped<IAuthorizationHandler, ActiveUserAuthorizationHandler>();
        _ = serviceCollection.AddScoped<IAuthorizationHandler, AdministratorAuthorizationHandler>();
        if (environmentManager.UsesDevelopmentAuthentication)
        {
            _ = serviceCollection.AddHostedService<DevelopmentUserSeeding>();
        }

        RegisterSignIn(serviceCollection, environmentManager);
        RegisterOpenIddict(serviceCollection, environmentManager, appCatalog);
        _ = serviceCollection.AddAuthorizationBuilder()
            .AddPolicy(UserAuthorizationPolicies.ActiveUser, policy => policy
                .AddAuthenticationSchemes(OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme)
                .RequireAuthenticatedUser()
                .AddRequirements(new ActiveUserRequirement()))
            .AddPolicy(UserAuthorizationPolicies.Administrator, policy => policy
                .AddAuthenticationSchemes(OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme)
                .RequireRole(LauncherRoles.Administrator)
                .AddRequirements(new AdministratorRequirement()));
    }

    /// <summary>
    /// Registers the suite session cookie, and Google sign-in unless signing in with development identities.
    /// </summary>
    private static void RegisterSignIn(IServiceCollection serviceCollection, EnvironmentManager environmentManager)
    {
        bool isDevelopment = environmentManager.UsesDevelopmentAuthentication;
        AuthenticationBuilder authentication = serviceCollection.AddAuthentication(HubSession.Scheme)
            .AddCookie(HubSession.Scheme, options =>
            {
                options.Cookie.Name = "hub_session";
                options.Cookie.HttpOnly = true;
                options.Cookie.SameSite = SameSiteMode.Lax;
                options.Cookie.SecurePolicy = isDevelopment ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
                options.ExpireTimeSpan = HubSession.Lifetime;
                options.SlidingExpiration = false;
                options.LoginPath = HubAuthenticationDefaults.DevelopmentPath;
            });
        if (isDevelopment)
        {
            return;
        }
        _ = authentication.AddOpenIdConnect(HubAuthenticationDefaults.GoogleScheme, options =>
        {
            options.Authority = "https://accounts.google.com";
            options.ClientId = environmentManager.GoogleClientId
                ?? throw new InvalidOperationException("Environment variable 'GOOGLE_CLIENT_ID' is not set.");
            options.ClientSecret = environmentManager.GoogleClientSecret
                ?? throw new InvalidOperationException("Environment variable 'GOOGLE_CLIENT_SECRET' is not set.");
            options.ResponseType = "code";
            options.UsePkce = true;
            options.MapInboundClaims = false;
            options.SignInScheme = HubSession.Scheme;
            options.CallbackPath = "/signin-google";
            options.Scope.Clear();
            options.Scope.Add(Scopes.OpenId);
            options.Scope.Add(Scopes.Email);
            options.Scope.Add(Scopes.Profile);
            options.Events.OnTokenValidated = GoogleIdentityEvents.ResolveAsync;
        });
    }

    /// <summary>
    /// Registers the OpenIddict server, and validation of the identity service's own launcher tokens.
    /// </summary>
    private static void RegisterOpenIddict(
        IServiceCollection serviceCollection,
        EnvironmentManager environmentManager,
        ConfiguredAppCatalog appCatalog)
    {
        _ = serviceCollection.AddOpenIddict().AddServer(options =>
        {
            _ = options.SetIssuer(environmentManager.Issuer)
                .SetAuthorizationEndpointUris("connect/authorize")
                .SetTokenEndpointUris("connect/token")
                .SetEndSessionEndpointUris("connect/endsession")
                .SetRevocationEndpointUris("connect/revoke")
                .AllowAuthorizationCodeFlow()
                .AllowRefreshTokenFlow()
                .RequireProofKeyForCodeExchange()
                .RegisterScopes([
                    Scopes.Email,
                    Scopes.Profile,
                    Scopes.OfflineAccess,
                    ClientRegistration.LauncherClientId,
                    .. appCatalog.Apps.Select(app => app.Id),
                ])
                .AddSigningKey(SigningKeys.LoadOrCreate(environmentManager.KeysDirectory, "signing"))
                .AddEncryptionKey(SigningKeys.LoadOrCreate(environmentManager.KeysDirectory, "encryption"))
                .DisableAccessTokenEncryption()
                .SetAccessTokenLifetime(HubAuthenticationDefaults.AccessTokenLifetime)
                .SetRefreshTokenLifetime(HubSession.Lifetime)
                .SetRefreshTokenReuseLeeway(HubAuthenticationDefaults.RefreshTokenReuseLeeway);
            OpenIddictServerAspNetCoreBuilder aspNetCore = options.UseAspNetCore()
                .EnableAuthorizationEndpointPassthrough()
                .EnableTokenEndpointPassthrough()
                .EnableEndSessionEndpointPassthrough();
            if (environmentManager.UsesDevelopmentAuthentication)
            {
                _ = aspNetCore.DisableTransportSecurityRequirement();
            }
        });

        // The API accepts the identity service's own launcher tokens, validated without a network call.
        _ = serviceCollection.AddOpenIddict().AddValidation(options =>
        {
            _ = options.UseLocalServer();
            _ = options.UseAspNetCore();
            _ = options.AddAudiences(ClientRegistration.LauncherClientId);
        });
    }
}
