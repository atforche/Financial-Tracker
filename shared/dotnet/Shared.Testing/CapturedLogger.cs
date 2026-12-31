using System.Collections.Concurrent;
using Microsoft.Extensions.Logging;

namespace Shared.Testing;

/// <summary>
/// Writes one category's log messages, including their structured values and scopes, to <see cref="CapturedLogs"/>.
/// </summary>
internal sealed class CapturedLogger(string categoryName, ConcurrentQueue<string> messages) : ILogger
{
    /// <inheritdoc/>
    public IDisposable? BeginScope<TState>(TState state)
        where TState : notnull
    {
        messages.Enqueue($"{categoryName} scope: {Describe(state)}");
        return null;
    }

    /// <inheritdoc/>
    public bool IsEnabled(LogLevel logLevel) => true;

    /// <inheritdoc/>
    public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
    {
        ArgumentNullException.ThrowIfNull(formatter);
        messages.Enqueue($"{logLevel} {categoryName}: {formatter(state, exception)} {Describe(state)} {exception}");
    }

    /// <summary>
    /// Writes out a message's structured values, which a sink could record even when the message text leaves them out.
    /// </summary>
    private static string Describe<TState>(TState state) => state is IEnumerable<KeyValuePair<string, object?>> values
        ? string.Join(", ", values.Select(value => $"{value.Key}={value.Value}"))
        : state?.ToString() ?? "";
}
