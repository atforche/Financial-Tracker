using Domain.Users;
using Microsoft.Extensions.DependencyInjection;

namespace Domain;

/// <summary>
/// Registers the services of the Domain assembly.
/// </summary>
public static class ServiceManager
{
    /// <summary>
    /// Registers the domain services in a service collection.
    /// </summary>
    /// <param name="serviceCollection">Service collection.</param>
    public static void Register(IServiceCollection serviceCollection) =>
        _ = serviceCollection.AddScoped<UserManagementService>();
}
