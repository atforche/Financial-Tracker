namespace Tests.Support;

/// <summary>
/// A clock that tests can move forward.
/// </summary>
internal sealed class TestClock : TimeProvider
{
    private DateTimeOffset _now = DateTimeOffset.UtcNow;

    /// <inheritdoc/>
    public override DateTimeOffset GetUtcNow() => _now;

    /// <summary>
    /// Moves the clock forward.
    /// </summary>
    public void Advance(TimeSpan duration) => _now += duration;
}
