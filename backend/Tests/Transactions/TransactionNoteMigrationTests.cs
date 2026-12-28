namespace Tests.Transactions;

/// <summary>
/// Tests for the migration that replaces required Transaction descriptions with optional notes.
/// </summary>
public sealed class TransactionNoteMigrationTests
{
    private const string PreviousMigration = "20261112132859_AddBalanceAdjustments";

    private static readonly Guid PeriodId = Guid.Parse("10000000-0000-0000-0000-000000000000");
    private static readonly Guid AccountId = Guid.Parse("20000000-0000-0000-0000-000000000001");
    private static readonly Guid DescribedId = Guid.Parse("40000000-0000-0000-0000-000000000001");
    private static readonly Guid BlankId = Guid.Parse("40000000-0000-0000-0000-000000000002");

    /// <summary>
    /// Descriptions are kept as trimmed notes, and blank ones become no note.
    /// </summary>
    [Fact]
    public async Task MigrationKeepsDescriptionsAsNotes()
    {
        await using MigrationTestDatabase database = await MigrationTestDatabase.CreateAsync(PreviousMigration);
        await database.ExecuteAsync(
            """
            INSERT INTO "AccountingPeriods" ("Id", "Year", "Month", "Name", "IsOpen") VALUES ({0}, 2026, 7, 'July 2026', 1)
            """, PeriodId);
        await database.ExecuteAsync(
            """
            INSERT INTO "Accounts" ("Id", "Name", "Type", "OpeningAccountingPeriodId", "DateOpened", "OnboardedBalance") VALUES
                ({0}, '401k', 'Retirement', NULL, NULL, 0)
            """, AccountId);
        await InsertAdjustmentAsync(database, DescribedId, 1, "Ceiling fan ");
        await InsertAdjustmentAsync(database, BlankId, 2, " ");

        await database.MigrateAsync();

        Assert.Equal(1m, await database.ScalarDecimalAsync(
            "SELECT COUNT(*) FROM \"Transactions\" WHERE \"Id\" = {0} AND \"Note\" = 'Ceiling fan'", DescribedId));
        Assert.Equal(1m, await database.ScalarDecimalAsync(
            "SELECT COUNT(*) FROM \"Transactions\" WHERE \"Id\" = {0} AND \"Note\" IS NULL", BlankId));
    }

    private static Task InsertAdjustmentAsync(MigrationTestDatabase database, Guid transactionId, int sequence, string description) =>
        database.ExecuteAsync(
            """
            INSERT INTO "Transactions" ("Id", "AccountingPeriodId", "Amount", "Date", "Description", "Sequence", "Type", "BalanceAdjustment_AccountId")
            VALUES ({0}, {1}, '10', '2026-07-15', {2}, {3}, 5, {4})
            """, transactionId, PeriodId, description, sequence, AccountId);
}
