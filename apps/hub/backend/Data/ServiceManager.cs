using Data.Users;
using Domain.Users;
using Microsoft.Extensions.DependencyInjection;

namespace Data;

/// <summary>
/// Registers the services of the Data assembly.
/// </summary>
public static class ServiceManager
{
    /// <summary>
    /// Registers the database, OpenIddict's stores, and the repositories in a service collection.
    /// </summary>
    /// <param name="serviceCollection">Service collection.</param>
    public static void Register(IServiceCollection serviceCollection)
    {
        _ = serviceCollection.AddSingleton<EnvironmentManager>();
        _ = serviceCollection.AddDbContext<DatabaseContext>((services, options) =>
            DatabaseContext.Configure(options, services.GetRequiredService<EnvironmentManager>().DatabasePath));
        _ = serviceCollection.AddOpenIddict().AddCore(options => options.UseEntityFrameworkCore().UseDbContext<DatabaseContext>());
        _ = serviceCollection.AddScoped<UnitOfWork>();

        _ = serviceCollection.AddScoped<IUserRepository, UserRepository>();
        _ = serviceCollection.AddScoped<IInvitationRepository, InvitationRepository>();
        _ = serviceCollection.AddScoped<IAuditEventRepository, AuditEventRepository>();
        _ = serviceCollection.AddScoped<DevelopmentUsers>();
    }
}
