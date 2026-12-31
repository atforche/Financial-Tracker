using System.Diagnostics.CodeAnalysis;
using Domain.Apps;

namespace Rest.Apps;

/// <summary>
/// The app list, read from the <c>Apps</c> configuration section.
/// </summary>
public sealed class ConfiguredAppCatalog : IAppCatalog
{
    private readonly Dictionary<string, App> _apps;

    /// <summary>
    /// Constructs a new instance of this class.
    /// </summary>
    public ConfiguredAppCatalog(IReadOnlyDictionary<string, AppSettings> settings)
    {
        ArgumentNullException.ThrowIfNull(settings);
        _apps = settings.ToDictionary(
            entry => entry.Key,
            entry => new App(entry.Key, entry.Value.Name, entry.Value.Description, entry.Value.Icon, entry.Value.Roles, entry.Value.Url),
            StringComparer.Ordinal);
    }

    /// <inheritdoc/>
    public IReadOnlyCollection<App> Apps => _apps.Values;

    /// <inheritdoc/>
    public bool TryGet(string? appId, [NotNullWhen(true)] out App? app)
    {
        app = null;
        return appId != null && _apps.TryGetValue(appId, out app);
    }
}
