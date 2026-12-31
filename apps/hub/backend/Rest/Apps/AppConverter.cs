using Domain.Apps;
using Models;
using Models.Apps;

namespace Rest.Apps;

/// <summary>
/// Converts apps to REST API models.
/// </summary>
internal static class AppConverter
{
    /// <summary>
    /// Converts an app to its REST representation.
    /// </summary>
    internal static AppModel ToModel(App app) => new()
    {
        Id = app.Id,
        Name = app.Name,
        Description = app.Description,
        Icon = app.Icon,
        Roles = app.Roles,
        Url = app.Url,
    };

    /// <summary>
    /// Converts a collection of apps to a REST collection.
    /// </summary>
    internal static CollectionModel<AppModel> ToModel(IReadOnlyCollection<App> apps) => new()
    {
        Items = apps.Select(ToModel).ToList(),
        TotalCount = apps.Count,
    };
}
