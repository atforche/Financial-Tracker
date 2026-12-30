using System.Net;
using Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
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
    /// An app with a URL and secret becomes a client with the sign-in callback, and an app without them does not.
    /// </summary>
    [Fact]
    public async Task ConfiguredAppsBecomeClients()
    {
        string databasePath = TestStore.CreateDatabasePath();
        try
        {
            await MigrateAsync(databasePath);
            await using HubFactory factory = CreateFactory(databasePath, "first-secret");
            using HttpClient client = factory.CreateClient();
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync(new Uri("/health", UriKind.Relative))).StatusCode);

            await using AsyncServiceScope scope = factory.Services.CreateAsyncScope();
            IOpenIddictApplicationManager manager = scope.ServiceProvider.GetRequiredService<IOpenIddictApplicationManager>();
            object finance = await manager.FindByClientIdAsync("finance") ?? throw new InvalidOperationException();
            Assert.Equal(
                [new Uri("https://finance.example.test/" + ClientRegistration.CallbackPath)],
                (await manager.GetRedirectUrisAsync(finance)).Select(uri => new Uri(uri)));
            Assert.Contains(
                OpenIddictConstants.Permissions.Prefixes.Scope + "finance",
                await manager.GetPermissionsAsync(finance));
            Assert.True(await manager.ValidateClientSecretAsync(finance, "first-secret"));
            Assert.Null(await manager.FindByClientIdAsync("notes"));
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            File.Delete(databasePath);
        }
    }

    /// <summary>
    /// Restarting with a new secret updates the existing client instead of adding another.
    /// </summary>
    [Fact]
    public async Task RestartUpdatesExistingClients()
    {
        string databasePath = TestStore.CreateDatabasePath();
        try
        {
            await MigrateAsync(databasePath);
            await using (HubFactory first = CreateFactory(databasePath, "first-secret"))
            {
                _ = first.Services;
            }
            await using HubFactory second = CreateFactory(databasePath, "second-secret");
            _ = second.Services;

            await using AsyncServiceScope scope = second.Services.CreateAsyncScope();
            IOpenIddictApplicationManager manager = scope.ServiceProvider.GetRequiredService<IOpenIddictApplicationManager>();
            Assert.Equal(1, await manager.CountAsync());
            object finance = await manager.FindByClientIdAsync("finance") ?? throw new InvalidOperationException();
            Assert.True(await manager.ValidateClientSecretAsync(finance, "second-secret"));
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            File.Delete(databasePath);
        }
    }

    private static async Task MigrateAsync(string databasePath)
    {
        DbContextOptionsBuilder<DatabaseContext> options = new();
        DatabaseContext.Configure(options, databasePath);
        await using DatabaseContext context = new(options.Options);
        await context.Database.MigrateAsync();
    }

    private static HubFactory CreateFactory(string databasePath, string clientSecret) => new(databasePath, clientSecret);

    /// <summary>
    /// Hosts the identity service with finance configured to sign in, and a second app that is not.
    /// </summary>
    private sealed class HubFactory(string databasePath, string clientSecret) : WebApplicationFactory<Program>
    {
        /// <inheritdoc/>
        protected override void ConfigureWebHost(IWebHostBuilder builder) => builder
            .UseSetting("DATABASE_PATH", databasePath)
            .UseSetting("Apps:finance:Url", "https://finance.example.test/")
            .UseSetting("Apps:finance:ClientSecret", clientSecret)
            .UseSetting("Apps:notes:Name", "Notes")
            .UseSetting("Apps:notes:Roles:0", "editor");
    }
}
