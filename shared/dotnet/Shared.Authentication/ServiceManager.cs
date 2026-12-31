using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection;

namespace Shared.Authentication;

/// <summary>
/// Registers the checking of the hub's access tokens.
/// </summary>
public static class ServiceManager
{
    /// <summary>
    /// Leeway for clocks that differ between the hub and the app. Both run on the same machine.
    /// </summary>
    private static readonly TimeSpan ClockSkew = TimeSpan.FromSeconds(30);

    /// <summary>
    /// Registers JWT bearer authentication for the hub's access tokens to this app, the current-user accessor, and the
    /// role requirement's handler. Tokens are checked against the hub's published keys, with no call to the hub per
    /// request.
    /// </summary>
    /// <param name="serviceCollection">The app's services.</param>
    /// <param name="appId">The app's id at the hub, the audience of its tokens.</param>
    public static void Register(IServiceCollection serviceCollection, string appId)
    {
        _ = serviceCollection.AddSingleton<EnvironmentManager>();
        _ = serviceCollection.AddHttpContextAccessor();
        _ = serviceCollection.AddScoped<ICurrentHubUserAccessor, CurrentHubUserAccessor>();
        _ = serviceCollection.AddSingleton<IAuthorizationHandler, HubRoleAuthorizationHandler>();

        _ = serviceCollection.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        _ = serviceCollection.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<EnvironmentManager>((options, environment) =>
            {
                string issuer = environment.Issuer.ToString();
                options.MetadataAddress = environment.MetadataAddress.ToString();
                // Inside the Docker network the hub's internal address is plain HTTP.
                options.RequireHttpsMetadata = environment.MetadataAddress.Scheme == Uri.UriSchemeHttps;
                options.MapInboundClaims = false;
                options.TokenValidationParameters.ValidIssuer = issuer;
                options.TokenValidationParameters.ValidAudience = appId;
                options.TokenValidationParameters.ValidTypes = ["at+jwt"];
                options.TokenValidationParameters.NameClaimType = HubClaimTypes.Name;
                options.TokenValidationParameters.RoleClaimType = HubClaimTypes.Role;
                options.TokenValidationParameters.ClockSkew = ClockSkew;
            });
    }
}
