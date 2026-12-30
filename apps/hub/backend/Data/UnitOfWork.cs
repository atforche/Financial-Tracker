using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Data;

/// <summary>
/// An atomic unit of work to be committed to the database.
/// </summary>
public class UnitOfWork(DatabaseContext context)
{
    /// <summary>
    /// Saves the changes made in this unit of work.
    /// </summary>
    public async Task SaveChangesAsync() => await context.SaveChangesAsync();

    /// <summary>
    /// Begins a database transaction for changes that must be serialized.
    /// </summary>
    /// <param name="isolationLevel">Isolation level requested from the provider.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The active database transaction.</returns>
    public Task<IDbContextTransaction> BeginTransactionAsync(
        IsolationLevel isolationLevel = IsolationLevel.Serializable,
        CancellationToken cancellationToken = default) =>
        context.Database.BeginTransactionAsync(isolationLevel, cancellationToken);
}
