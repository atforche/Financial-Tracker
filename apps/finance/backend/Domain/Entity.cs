namespace Domain;

/// <summary>
/// Base class for every entity, which are equal when their identifiers are.
/// </summary>
public abstract class Entity : IEquatable<Entity>
{
    /// <summary>
    /// Identifier of this entity.
    /// </summary>
    public Guid Id { get; }

    /// <summary>
    /// Constructs a new instance of this class with the given identifier.
    /// </summary>
    protected Entity(Guid id)
    {
        Id = id;
    }

    /// <summary>
    /// Constructs an instance for Entity Framework Core, which then sets the identifier.
    /// </summary>
    protected Entity()
    {
    }

    /// <inheritdoc/>
    public override bool Equals(object? obj) => obj is Entity other && Equals(other);

    /// <inheritdoc/>
    public bool Equals(Entity? other) => other is not null && other.Id == Id;

    /// <summary>
    /// Determines whether two entities are equal.
    /// </summary>
    public static bool operator ==(Entity? first, Entity? second) => first?.Equals(second) ?? (second is null);

    /// <summary>
    /// Determines whether two entities are not equal.
    /// </summary>
    public static bool operator !=(Entity? first, Entity? second) => !(first == second);

    /// <inheritdoc/>
    public override int GetHashCode() => Id.GetHashCode();
}
