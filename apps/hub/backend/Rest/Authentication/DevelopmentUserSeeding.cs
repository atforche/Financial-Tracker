using Data.Users;

namespace Rest.Authentication;

/// <summary>
/// Creates the development identities when the service starts with development sign-in.
/// </summary>
internal sealed class DevelopmentUserSeeding(IServiceScopeFactory scopeFactory, TimeProvider timeProvider) : IHostedService
{
    /// <inheritdoc/>
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        await using AsyncServiceScope scope = scopeFactory.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<DevelopmentUsers>()
            .EnsureAsync(timeProvider.GetUtcNow().UtcDateTime, cancellationToken);
    }

    /// <inheritdoc/>
    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
