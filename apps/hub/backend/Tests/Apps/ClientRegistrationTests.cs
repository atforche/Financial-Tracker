using System.Net;
using Microsoft.Extensions.DependencyInjection;
using OpenIddict.Abstractions;
using Rest.Apps;

namespace Tests.Apps;

/// <summary>
/// Tests that the identity service registers each configured app as a client when it starts.
/// </summary>
public sealed class ClientRegistrationTests
{
    /// <summary>
    /// Apps with a URL and secret become clients with the sign-in callback, and an app without them does not.
    /// </summary>
    [Fact]
    public async Task ConfiguredAppsBecomeClients()
    {
        await using HubFactory factory = new();
        using HttpClient client = factory.CreateClient();
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync(new Uri("/health/ready", UriKind.Relative))).StatusCode);

        await factory.WithScopeAsync(async services =>
        {
            IOpenIddictApplicationManager manager = services.GetRequiredService<IOpenIddictApplicationManager>();
            object finance = await manager.FindByClientIdAsync("finance") ?? throw new InvalidOperationException();
            Assert.Equal(
                [new Uri(HubFactory.FinanceUrl + ClientRegistration.CallbackPath)],
                (await manager.GetRedirectUrisAsync(finance)).Select(uri => new Uri(uri)));
            Assert.Contains(OpenIddictConstants.Permissions.Prefixes.Scope + "finance", await manager.GetPermissionsAsync(finance));
            Assert.True(await manager.ValidateClientSecretAsync(finance, HubFactory.ClientSecret));
            Assert.NotNull(await manager.FindByClientIdAsync("notes"));
            Assert.NotNull(await manager.FindByClientIdAsync(ClientRegistration.LauncherClientId));
            Assert.Null(await manager.FindByClientIdAsync("photos"));
        });
    }

    /// <summary>
    /// Restarting with a new secret updates the existing client instead of adding another.
    /// </summary>
    [Fact]
    public async Task RestartUpdatesExistingClients()
    {
        string directory = Path.Combine(Path.GetTempPath(), $"forche-hub-restart-{Guid.NewGuid():N}");
        try
        {
            await using (HubFactory first = new("first-secret", directory))
            {
                _ = first.Services;
            }
            await using HubFactory second = new("second-secret", directory);
            await second.WithScopeAsync(async services =>
            {
                IOpenIddictApplicationManager manager = services.GetRequiredService<IOpenIddictApplicationManager>();
                Assert.Equal(3, await manager.CountAsync());
                object finance = await manager.FindByClientIdAsync("finance") ?? throw new InvalidOperationException();
                Assert.True(await manager.ValidateClientSecretAsync(finance, "second-secret"));
            });
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            Directory.Delete(directory, recursive: true);
        }
    }
}
