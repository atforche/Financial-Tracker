using System.Diagnostics.CodeAnalysis;

namespace Domain.Apps;

/// <summary>
/// The apps in the suite, as configured for this deployment.
/// </summary>
public interface IAppCatalog
{
    /// <summary>
    /// Gets every configured app.
    /// </summary>
    IReadOnlyCollection<App> Apps { get; }

    /// <summary>
    /// Attempts to find an app by its identifier.
    /// </summary>
    bool TryGet(string? appId, [NotNullWhen(true)] out App? app);
}
