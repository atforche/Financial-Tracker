using Data;
using Data.Finance;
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

// Moving the suite onto the hub: the first start copies finance's users across, while the hub has none.
string? financeDatabasePath = Environment.GetEnvironmentVariable("FINANCE_DATABASE_PATH");
if (!string.IsNullOrWhiteSpace(financeDatabasePath))
{
    int imported = await new FinanceImport(databaseContext).ImportAsync(financeDatabasePath);
    Console.WriteLine(imported == 0
        ? "The hub already has users, so finance's users were not imported."
        : $"Imported {imported} users from the Financial Tracker.");
}

string? bootstrapAdminEmail = Environment.GetEnvironmentVariable("BOOTSTRAP_ADMIN_EMAIL");
if (!string.IsNullOrWhiteSpace(bootstrapAdminEmail))
{
    await new BootstrapInvitation(databaseContext).CreateAsync(bootstrapAdminEmail);
    Console.WriteLine("Bootstrap administrator invitation is ready.");
}
