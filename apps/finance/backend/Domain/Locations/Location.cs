namespace Domain.Locations;

/// <summary>
/// Entity representing an external party used by a Transaction endpoint.
/// </summary>
public sealed class Location : Entity
{
    /// <summary>
    /// Canonical display name for this Location.
    /// </summary>
    public string Name { get; internal set; }

    /// <summary>
    /// Normalized name used to enforce Location identity.
    /// </summary>
    public string NormalizedName { get; internal set; }

    /// <summary>
    /// Whether the user dismissed the suggestion that money is spent at this Location regularly.
    /// </summary>
    public bool IgnoresRecurringChargeSuggestions { get; private set; }

    /// <summary>
    /// Constructs a new Location.
    /// </summary>
    internal Location(string name, string normalizedName)
        : base(Guid.NewGuid())
    {
        Name = name;
        NormalizedName = normalizedName;
    }

    /// <summary>
    /// Stops suggesting that money is spent at this Location regularly.
    /// </summary>
    public void DismissRecurringChargeSuggestions() => IgnoresRecurringChargeSuggestions = true;

    /// <summary>
    /// Constructs a default Location for persistence.
    /// </summary>
    private Location()
        : base()
    {
        Name = "";
        NormalizedName = "";
    }
}
