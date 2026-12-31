using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Data;

/// <summary>
/// Creates the database context for Entity Framework Core design-time commands.
/// </summary>
public sealed class DesignTimeDatabaseContextFactory : IDesignTimeDbContextFactory<DatabaseContext>
{
    /// <inheritdoc />
    public DatabaseContext CreateDbContext(string[] args)
    {
        DbContextOptionsBuilder<DatabaseContext> options = new();
        DatabaseContext.Configure(options, ":memory:");
        return new DatabaseContext(options.Options);
    }
}
