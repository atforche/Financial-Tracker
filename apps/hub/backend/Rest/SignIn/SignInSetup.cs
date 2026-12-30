using System.Security.Claims;
using Data;
using Data.Users;
using Domain.Apps;
using Domain.Users;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.HttpOverrides;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace Rest.SignIn;

/// <summary>
/// Configures the session, Google sign-in, and the OpenIddict server.
/// </summary>
public static class SignInSetup
{
    /// <summary>
    /// How long an access token lasts, and so the longest that removed access can still be used.
    /// </summary>
    public static readonly TimeSpan AccessTokenLifetime = TimeSpan.FromMinutes(10);

    /// <summary>
    /// How long an already-used refresh token is still accepted, so that two requests refreshing together do not
    /// count as reuse.
    /// </summary>
    public static readonly TimeSpan RefreshTokenReuseLeeway = TimeSpan.FromSeconds(5);

    /// <summary>
    /// Registers the sign-in services.
    /// </summary>
    public static void AddHubSignIn(this IServiceCollection services, SignInSettings settings, IAppCatalog apps)
    {
        ArgumentNullException.ThrowIfNull(settings);
        ArgumentNullException.ThrowIfNull(apps);
        _ = services.AddSingleton(settings);
        _ = services.AddScoped<IdentityResolver>();

        AuthenticationBuilder authentication = services.AddAuthentication(HubSession.Scheme).AddCookie(HubSession.Scheme, options =>
        {
            options.Cookie.Name = "hub_session";
            options.Cookie.HttpOnly = true;
            options.Cookie.SameSite = SameSiteMode.Lax;
            options.Cookie.SecurePolicy = settings.IsDevelopment ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
            options.ExpireTimeSpan = HubSession.Lifetime;
            options.SlidingExpiration = false;
            options.LoginPath = SignInPages.DevelopmentPath;
        });
        if (!settings.IsDevelopment)
        {
            _ = authentication.AddOpenIdConnect(AuthorizationEndpoints.GoogleScheme, options =>
            {
                options.Authority = "https://accounts.google.com";
                options.ClientId = settings.GoogleClientId;
                options.ClientSecret = settings.GoogleClientSecret;
                options.ResponseType = "code";
                options.UsePkce = true;
                options.MapInboundClaims = false;
                options.SignInScheme = HubSession.Scheme;
                options.CallbackPath = "/signin-google";
                options.Scope.Clear();
                options.Scope.Add(Scopes.OpenId);
                options.Scope.Add(Scopes.Email);
                options.Scope.Add(Scopes.Profile);
                options.Events.OnTokenValidated = ResolveGoogleIdentityAsync;
            });
        }

        _ = services.AddOpenIddict().AddServer(options =>
        {
            _ = options.SetIssuer(settings.Issuer)
                .SetAuthorizationEndpointUris("connect/authorize")
                .SetTokenEndpointUris("connect/token")
                .SetEndSessionEndpointUris("connect/endsession")
                .SetRevocationEndpointUris("connect/revoke")
                .AllowAuthorizationCodeFlow()
                .AllowRefreshTokenFlow()
                .RequireProofKeyForCodeExchange()
                .RegisterScopes([Scopes.Email, Scopes.Profile, Scopes.OfflineAccess, .. apps.Apps.Select(app => app.Id)])
                .AddSigningKey(SigningKeys.LoadOrCreate(settings.KeysDirectory, "signing"))
                .AddEncryptionKey(SigningKeys.LoadOrCreate(settings.KeysDirectory, "encryption"))
                .DisableAccessTokenEncryption()
                .SetAccessTokenLifetime(AccessTokenLifetime)
                .SetRefreshTokenLifetime(HubSession.Lifetime)
                .SetRefreshTokenReuseLeeway(RefreshTokenReuseLeeway);
            OpenIddictServerAspNetCoreBuilder aspNetCore = options.UseAspNetCore()
                .EnableAuthorizationEndpointPassthrough()
                .EnableTokenEndpointPassthrough()
                .EnableEndSessionEndpointPassthrough();
            if (settings.IsDevelopment)
            {
                _ = aspNetCore.DisableTransportSecurityRequirement();
            }
        });

        if (settings.IsDevelopment)
        {
            _ = services.AddHostedService<DevelopmentUserSeeding>();
        }
    }

    /// <summary>
    /// Adds the sign-in middleware and endpoints.
    /// </summary>
    public static void UseHubSignIn(this WebApplication app, SignInSettings settings)
    {
        ArgumentNullException.ThrowIfNull(app);
        // The service runs only behind the suite's proxy, which terminates HTTPS and sets these headers.
        ForwardedHeadersOptions forwarded = new() { ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto };
        forwarded.KnownIPNetworks.Clear();
        forwarded.KnownProxies.Clear();
        _ = app.UseForwardedHeaders(forwarded);
        _ = app.UseAuthentication();
        AuthorizationEndpoints.Map(app);
        SignInPages.Map(app, settings);
    }

    /// <summary>
    /// Replaces the Google identity with the user it resolves to, or sends the browser to the refused page.
    /// </summary>
    private static async Task ResolveGoogleIdentityAsync(TokenValidatedContext context)
    {
        ClaimsPrincipal? google = context.Principal;
        IdentityResolver resolver = context.HttpContext.RequestServices.GetRequiredService<IdentityResolver>();
        User? user = await resolver.ResolveAsync(
            google?.FindFirst(Claims.Subject)?.Value,
            google?.FindFirst(Claims.Email)?.Value,
            string.Equals(google?.FindFirst(Claims.EmailVerified)?.Value, "true", StringComparison.OrdinalIgnoreCase),
            google?.FindFirst(Claims.Name)?.Value);
        if (user == null)
        {
            context.HandleResponse();
            context.Response.Redirect(SignInPages.RefusedPath);
            return;
        }
        TimeProvider timeProvider = context.HttpContext.RequestServices.GetRequiredService<TimeProvider>();
        context.Principal = HubSession.CreatePrincipal(user.Id, timeProvider.GetUtcNow());
    }

    /// <summary>
    /// Creates the development identities when the service starts in development mode.
    /// </summary>
    private sealed class DevelopmentUserSeeding(IServiceScopeFactory scopeFactory, TimeProvider timeProvider) : IHostedService
    {
        /// <inheritdoc/>
        public async Task StartAsync(CancellationToken cancellationToken)
        {
            await using AsyncServiceScope scope = scopeFactory.CreateAsyncScope();
            await new DevelopmentUsers(
                scope.ServiceProvider.GetRequiredService<DatabaseContext>(),
                scope.ServiceProvider.GetRequiredService<IAppCatalog>()).EnsureAsync(timeProvider.GetUtcNow().UtcDateTime, cancellationToken);
        }

        /// <inheritdoc/>
        public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
    }
}
