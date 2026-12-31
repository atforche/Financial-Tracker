using System.Diagnostics.CodeAnalysis;
using Domain.Apps;

namespace Data.Users;

/// <summary>
/// An empty app list, for user management that grants no apps, such as the bootstrap invitation.
/// </summary>
internal sealed class NoAppCatalog : IAppCatalog
{
    /// <inheritdoc/>
    public IReadOnlyCollection<App> Apps => [];

    /// <inheritdoc/>
    public bool TryGet(string? appId, [NotNullWhen(true)] out App? app)
    {
        app = null;
        return false;
    }
}
