using Data;
using Data.Users;
using Microsoft.EntityFrameworkCore;

string databasePath = Environment.GetEnvironmentVariable("DATABASE_PATH")
    ?? throw new InvalidOperationException("Environment variable 'DATABASE_PATH' is not set.");
if (string.IsNullOrWhiteSpace(databasePath))
{
    throw new InvalidOperationException("Environment variable 'DATABASE_PATH' must not be empty.");
}

DbContextOptionsBuilder<DatabaseContext> options = new();
DatabaseContext.Configure(options, databasePath);
await using DatabaseContext databaseContext = new(options.Options);

string[] migrationNames = [.. await databaseContext.Database.GetPendingMigrationsAsync()];
if (migrationNames.Length == 0)
{
    Console.WriteLine("The database is already up to date.");
}
else
{
    foreach (string migrationName in migrationNames)
    {
        Console.WriteLine($"Applying migration {migrationName}.");
    }
    await databaseContext.Database.MigrateAsync();
    Console.WriteLine("Database migrations completed successfully.");
}

string? bootstrapAdminEmail = Environment.GetEnvironmentVariable("BOOTSTRAP_ADMIN_EMAIL");
if (!string.IsNullOrWhiteSpace(bootstrapAdminEmail))
{
    await new BootstrapInvitation(databaseContext).CreateAsync(bootstrapAdminEmail);
    Console.WriteLine("Bootstrap administrator invitation is ready.");
}
