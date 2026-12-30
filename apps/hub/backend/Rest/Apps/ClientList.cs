namespace Rest.Apps;

/// <summary>
/// Every client of the identity service, by client identifier: each app, and the launcher.
/// </summary>
/// <param name="Clients">Each client's settings, keyed by its identifier.</param>
public sealed record ClientList(IReadOnlyDictionary<string, AppSettings> Clients);
