using System.Collections.Concurrent;
using Microsoft.Extensions.Logging;

namespace Tests.Support;

/// <summary>
/// Keeps every log message the host writes, at every level, so tests can check what reaches the logs.
/// </summary>
internal sealed class CapturedLogs : ILoggerProvider
{
    private readonly ConcurrentQueue<string> _messages = new();

    /// <summary>
    /// Every message written so far, with its category and any exception.
    /// </summary>
    public IReadOnlyCollection<string> Messages => _messages;

    /// <inheritdoc/>
    public ILogger CreateLogger(string categoryName) => new CapturedLogger(categoryName, _messages);

    /// <inheritdoc/>
    public void Dispose()
    {
    }
}
