using Microsoft.Data.Sqlite;

namespace Tests.Transactions;

/// <summary>
/// Tests for the migration that merges Spending, Income, Account, and Refund transactions into Account Transactions.
/// </summary>
public sealed class AccountTransactionMigrationTests
{
    private const string PreviousMigration = "20261228131908_ReplaceTransactionDescriptionWithNote";

    private static readonly Guid PeriodId = Guid.Parse("10000000-0000-0000-0000-000000000000");
    private static readonly Guid OtherPeriodId = Guid.Parse("10000000-0000-0000-0000-000000000001");
    private static readonly Guid CashId = Guid.Parse("20000000-0000-0000-0000-000000000001");
    private static readonly Guid CardId = Guid.Parse("20000000-0000-0000-0000-000000000002");
    private static readonly Guid LoanId = Guid.Parse("20000000-0000-0000-0000-000000000003");
    private static readonly Guid MarketId = Guid.Parse("30000000-0000-0000-0000-000000000001");
    private static readonly Guid EmployerId = Guid.Parse("30000000-0000-0000-0000-000000000002");
    private static readonly Guid GroceriesId = Guid.Parse("50000000-0000-0000-0000-000000000001");
    private static readonly Guid DiningId = Guid.Parse("50000000-0000-0000-0000-000000000002");
    private static readonly Guid IncomeSourceId = Guid.Parse("60000000-0000-0000-0000-000000000001");
    private static readonly Guid SpendingId = Guid.Parse("40000000-0000-0000-0000-000000000001");
    private static readonly Guid IncomeId = Guid.Parse("40000000-0000-0000-0000-000000000002");
    private static readonly Guid TransferId = Guid.Parse("40000000-0000-0000-0000-000000000003");
    private static readonly Guid RefundId = Guid.Parse("40000000-0000-0000-0000-000000000004");
    private static readonly Guid FundTransferId = Guid.Parse("40000000-0000-0000-0000-000000000005");
    private static readonly Guid AdjustmentId = Guid.Parse("40000000-0000-0000-0000-000000000006");

    /// <summary>
    /// Every type keeps its sources, destinations, posted dates, and fund assignments, even where the old tables reused IDs.
    /// </summary>
    [Fact]
    public async Task MigrationKeepsEveryTransactionsDetails()
    {
        await using MigrationTestDatabase database = await MigrationTestDatabase.CreateAsync(PreviousMigration);
        await SeedAsync(database);

        await database.MigrateAsync();

        await AssertSourceAsync(database, SpendingId, "Account", 0, CashId, "2026-07-16", null);
        await AssertSourceAsync(database, IncomeId, "Account", 1, null, null, EmployerId);
        await AssertSourceAsync(database, TransferId, "Account", 2, CashId, "2026-07-17", null);
        await AssertSourceAsync(database, RefundId, "Account", 4, null, null, MarketId);
        await AssertSourceAsync(database, FundTransferId, "Fund", 3, null, null, null);
        await AssertSourceAsync(database, AdjustmentId, "BalanceAdjustment", 5, null, null, null);
        await AssertDestinationAsync(database, SpendingId, null, null, MarketId, 30m, GroceriesId);
        await AssertDestinationAsync(database, SpendingId, LoanId, "2026-07-18", null, 20m, DiningId);
        await AssertDestinationAsync(database, IncomeId, CashId, "2026-07-19", null, 90m, GroceriesId);
        await AssertDestinationAsync(database, IncomeId, LoanId, null, null, 10m, null);
        await AssertDestinationAsync(database, TransferId, CardId, null, null, 25m, null);
        await AssertDestinationAsync(database, RefundId, CashId, "2026-07-20", null, 5m, DiningId);
        Assert.Equal(6m, await database.ScalarDecimalAsync("SELECT COUNT(*) FROM \"TransactionDestinations\""));
        Assert.Equal(4m, await database.ScalarDecimalAsync("SELECT COUNT(*) FROM \"TransactionDestinationFundAssignments\""));
        Assert.Equal(120m, await database.ScalarDecimalAsync("SELECT \"Amount\" FROM \"TransactionIncomeLines\" WHERE \"TransactionId\" = {0}", IncomeId));
        Assert.Equal(20m, await database.ScalarDecimalAsync("SELECT \"Amount\" FROM \"TransactionIncomeDeductions\" WHERE \"TransactionId\" = {0}", IncomeId));
        Assert.Equal(1m, await database.ScalarDecimalAsync(
            "SELECT COUNT(*) FROM \"Transactions\" WHERE \"Id\" = {0} AND \"ExpectedIncomeSourceId\" = {1}", IncomeId, IncomeSourceId));
        Assert.Equal(0m, await database.ScalarDecimalAsync("SELECT COUNT(*) FROM pragma_foreign_key_check"));
    }

    /// <summary>
    /// A lone income line for the whole amount becomes the note, unless there already is one, and real breakdowns are kept.
    /// </summary>
    [Theory]
    [InlineData(null, "Interest", "100", null, "Interest", 0)]
    [InlineData("", "Interest", "100", null, "Interest", 0)]
    [InlineData("Birthday money", "Check", "100.00", null, "Birthday money", 0)]
    [InlineData(null, "", "100", null, null, 0)]
    // A line and a deduction
    [InlineData(null, "Pay", "120", "INSERT INTO \"IncomeTransactionIncomeDeductions\" (\"Description\", \"Amount\", \"IncomeTransactionId\") VALUES ('Tax', '20', {0})", null, 1)]
    // Two lines
    [InlineData(null, "Pay", "60", "INSERT INTO \"IncomeTransactionIncomeLines\" (\"Description\", \"Amount\", \"IncomeTransactionId\") VALUES ('Bonus', '40', {0})", null, 2)]
    // A line that doesn't match the amount
    [InlineData(null, "Pay", "99", null, null, 1)]
    public async Task MigrationReplacesRedundantIncomeLinesWithNotes(
        string? note, string description, string amount, string? otherItem, string? expectedNote, int expectedLines)
    {
        await using MigrationTestDatabase database = await MigrationTestDatabase.CreateAsync(PreviousMigration);
        await SeedAsync(database);
        await database.ExecuteAsync("DELETE FROM \"IncomeTransactionIncomeDeductions\"");
        await database.ExecuteAsync("UPDATE \"IncomeTransactionIncomeLines\" SET \"Description\" = {0}, \"Amount\" = {1}", description, amount);
        if (note is not null)
        {
            await database.ExecuteAsync("UPDATE \"Transactions\" SET \"Note\" = {0} WHERE \"Id\" = {1}", note, IncomeId);
        }
        if (otherItem is not null)
        {
            await database.ExecuteAsync(otherItem, IncomeId);
        }

        await database.MigrateAsync();

        Assert.Equal(expectedLines, await database.ScalarDecimalAsync("SELECT COUNT(*) FROM \"TransactionIncomeLines\""));
        Assert.Equal(1m, await database.ScalarDecimalAsync(
            "SELECT COUNT(*) FROM \"Transactions\" WHERE \"Id\" = {0} AND COALESCE(\"Note\", '<none>') = {1}", IncomeId, expectedNote ?? "<none>"));
        Assert.Equal(0m, await database.ScalarDecimalAsync(
            "SELECT COUNT(*) FROM \"Transactions\" WHERE \"Id\" <> {0} AND \"Note\" IS NOT NULL", IncomeId));
    }

    /// <summary>
    /// A refund from an account keeps that account, and its fund balances move to the date the money arrived.
    /// </summary>
    [Fact]
    public async Task MigrationMovesFundBalancesOfRefundsFromAccounts()
    {
        await using MigrationTestDatabase database = await MigrationTestDatabase.CreateAsync(PreviousMigration);
        await SeedAsync(database);
        await database.ExecuteAsync(
            """
            UPDATE "RefundTransactionSources" SET "LocationId" = NULL, "AccountId" = {0}, "PostedDate" = '2026-07-17';
            UPDATE "Funds" SET "OnboardedBalance" = '100' WHERE "Id" = {1};
            """, LoanId, DiningId);
        // The refund's 5.00 was posted before the 20.10 of spending and another period's 1.00, and now belongs after them
        await AddFundHistoryAsync(database, 1, RefundId, PeriodId, "2026-07-17", 1, "105.0", "5.0");
        await AddFundHistoryAsync(database, 2, SpendingId, PeriodId, "2026-07-18", 1, "84.9", "-15.1");
        await AddFundHistoryAsync(database, 3, FundTransferId, OtherPeriodId, "2026-07-20", 1, "85.9", "1.0");
        await AddFundHistoryAsync(database, 4, AdjustmentId, PeriodId, "2026-07-21", 1, "87.9", "-13.1");

        await database.MigrateAsync();

        await AssertSourceAsync(database, RefundId, "Account", 4, LoanId, "2026-07-17", null);
        await AssertDestinationAsync(database, RefundId, CashId, "2026-07-20", null, 5m, DiningId);
        await AssertFundHistoryAsync(database, 2, "2026-07-18", 1, 79.9m, -20.1m);
        await AssertFundHistoryAsync(database, 3, "2026-07-20", 1, 80.9m, 1m);
        await AssertFundHistoryAsync(database, 1, "2026-07-20", 2, 85.9m, -15.1m);
        await AssertFundHistoryAsync(database, 4, "2026-07-21", 1, 87.9m, -13.1m);
    }

    /// <summary>
    /// A refund from an account that hasn't been posted to either account stays that way.
    /// </summary>
    [Fact]
    public async Task MigrationKeepsUnpostedRefundsFromAccounts()
    {
        await using MigrationTestDatabase database = await MigrationTestDatabase.CreateAsync(PreviousMigration);
        await SeedAsync(database);
        await database.ExecuteAsync(
            """
            UPDATE "RefundTransactionSources" SET "LocationId" = NULL, "AccountId" = {0};
            UPDATE "Transactions" SET "RefundTransaction_DestinationPostedDate" = NULL;
            """, LoanId);

        await database.MigrateAsync();

        await AssertSourceAsync(database, RefundId, "Account", 4, LoanId, null, null);
        await AssertDestinationAsync(database, RefundId, CashId, null, null, 5m, DiningId);
    }

    /// <summary>
    /// Anything that an Account Transaction couldn't represent exactly fails the migration and leaves the data as it was.
    /// </summary>
    [Theory]
    // A refund from two places
    [InlineData("INSERT INTO \"RefundTransactionSources\" (\"LocationId\", \"Amount\", \"RefundTransactionId\") SELECT \"LocationId\", '1', \"RefundTransactionId\" FROM \"RefundTransactionSources\"", "40000000-0000-0000-0000-000000000004")]
    // A refund that is posted to the account it went to but not the account it came from
    [InlineData("UPDATE \"RefundTransactionSources\" SET \"LocationId\" = NULL, \"AccountId\" = '20000000-0000-0000-0000-000000000003'", "40000000-0000-0000-0000-000000000004")]
    // Destinations that don't add up
    [InlineData("UPDATE \"AccountTransactionDestinations\" SET \"Amount\" = '24'", "40000000-0000-0000-0000-000000000003")]
    // Types that no longer match their accounts
    [InlineData("UPDATE \"AccountTransactionDestinations\" SET \"CreditAccountId\" = '20000000-0000-0000-0000-000000000003'", "40000000-0000-0000-0000-000000000003")]
    [InlineData("UPDATE \"SpendingTransactionDestinations\" SET \"CreditAccountId\" = '20000000-0000-0000-0000-000000000002' WHERE \"CreditAccountId\" IS NOT NULL", "40000000-0000-0000-0000-000000000001")]
    [InlineData("DELETE FROM \"IncomeTransactionIncomeDestinations\"", "40000000-0000-0000-0000-000000000002")]
    [InlineData("UPDATE \"Transactions\" SET \"IncomeTransaction_SourceLocationId\" = NULL", "40000000-0000-0000-0000-000000000002")]
    public async Task MigrationFailsOnUnexpectedData(string corruption, string transactionId)
    {
        await using MigrationTestDatabase database = await MigrationTestDatabase.CreateAsync(PreviousMigration);
        await SeedAsync(database);
        await database.ExecuteAsync(corruption);

        SqliteException exception = await Assert.ThrowsAsync<SqliteException>(() => database.MigrateAsync());

        Assert.Contains("account_transaction_migration_found_unexpected_transaction_data", exception.Message, StringComparison.Ordinal);
        Assert.Contains(transactionId, exception.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(2m, await database.ScalarDecimalAsync("SELECT COUNT(*) FROM \"SpendingTransactionDestinations\""));
        Assert.Equal(1m, await database.ScalarDecimalAsync("SELECT COUNT(*) FROM \"Transactions\" WHERE \"SpendingTransaction_DebitAccountId\" IS NOT NULL"));
        Assert.Equal(0m, await database.ScalarDecimalAsync("SELECT COUNT(*) FROM sqlite_master WHERE \"name\" = 'TransactionDestinations'"));
    }

    private static Task AddFundHistoryAsync(
        MigrationTestDatabase database, int id, Guid transactionId, Guid periodId, string date, int sequence, string postedBalance, string periodChange) =>
        database.ExecuteAsync(
            """
            INSERT INTO "FundBalanceHistories" ("Id", "FundId", "TransactionId", "AccountingPeriodId", "Date", "Sequence", "PostedBalance", "AccountingPeriodBalanceChange")
            VALUES ({0}, {1}, {2}, {3}, {4}, {5}, {6}, {7})
            """, GetHistoryId(id), DiningId, transactionId, periodId, date, sequence, postedBalance, periodChange);

    private static async Task AssertFundHistoryAsync(
        MigrationTestDatabase database, int id, string date, int sequence, decimal postedBalance, decimal periodChange)
    {
        Guid historyId = GetHistoryId(id);
        Assert.Equal(1m, await database.ScalarDecimalAsync(
            "SELECT COUNT(*) FROM \"FundBalanceHistories\" WHERE \"Id\" = {0} AND \"Date\" = {1} AND \"Sequence\" = {2}", historyId, date, sequence));
        Assert.Equal(postedBalance, await database.ScalarDecimalAsync("SELECT \"PostedBalance\" FROM \"FundBalanceHistories\" WHERE \"Id\" = {0}", historyId));
        Assert.Equal(periodChange, await database.ScalarDecimalAsync("SELECT \"AccountingPeriodBalanceChange\" FROM \"FundBalanceHistories\" WHERE \"Id\" = {0}", historyId));
    }

    private static Guid GetHistoryId(int id) => Guid.Parse($"70000000-0000-0000-0000-00000000000{id}");

    private static async Task SeedAsync(MigrationTestDatabase database)
    {
        await database.ExecuteAsync(
            "INSERT INTO \"AccountingPeriods\" (\"Id\", \"Year\", \"Month\", \"Name\", \"IsOpen\") VALUES ({0}, 2026, 7, 'July 2026', 1)", PeriodId);
        await database.ExecuteAsync(
            """
            INSERT INTO "Accounts" ("Id", "Name", "Type", "OpeningAccountingPeriodId", "DateOpened", "OnboardedBalance") VALUES
                ({0}, 'Cash', 'Standard', NULL, NULL, 0),
                ({1}, 'Card', 'CreditCard', NULL, NULL, 0),
                ({2}, 'Loan', 'Debt', NULL, NULL, 0)
            """, CashId, CardId, LoanId);
        await database.ExecuteAsync(
            "INSERT INTO \"Locations\" (\"Id\", \"Name\", \"NormalizedName\") VALUES ({0}, 'Market', 'MARKET'), ({1}, 'Employer', 'EMPLOYER')", MarketId, EmployerId);
        await database.ExecuteAsync(
            """
            INSERT INTO "Funds" ("Id", "Name", "Description", "OpeningAccountingPeriodId", "OnboardedBalance") VALUES
                ({0}, 'Groceries', '', NULL, 0), ({1}, 'Dining', '', NULL, 0)
            """, GroceriesId, DiningId);
        await database.ExecuteAsync(
            """
            INSERT INTO "Transactions" ("Id", "AccountingPeriodId", "Amount", "Date", "Sequence", "Type",
                "SpendingTransaction_DebitAccountId", "SpendingTransaction_DebitPostedDate",
                "IncomeTransaction_SourceLocationId", "IncomeTransaction_ExpectedIncomeSourceId", "TrackedAmount",
                "AccountTransaction_DebitAccountId", "AccountTransaction_DebitPostedDate",
                "RefundTransaction_DestinationAccountId", "RefundTransaction_DestinationPostedDate",
                "FundTransaction_DebitFundId", "BalanceAdjustment_AccountId") VALUES
                ({1}, {0}, '50', '2026-07-15', 1, 0, {7}, '2026-07-16', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
                ({2}, {0}, '100', '2026-07-15', 2, 1, NULL, NULL, {8}, {9}, '90', NULL, NULL, NULL, NULL, NULL, NULL),
                ({3}, {0}, '25', '2026-07-15', 3, 2, NULL, NULL, NULL, NULL, NULL, {7}, '2026-07-17', NULL, NULL, NULL, NULL),
                ({4}, {0}, '5', '2026-07-15', 4, 4, NULL, NULL, NULL, NULL, NULL, NULL, NULL, {7}, '2026-07-20', NULL, NULL),
                ({5}, {0}, '15', '2026-07-15', 5, 3, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, {10}, NULL),
                ({6}, {0}, '-3', '2026-07-15', 6, 5, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, {11})
            """,
            PeriodId, SpendingId, IncomeId, TransferId, RefundId, FundTransferId, AdjustmentId, CashId, EmployerId, IncomeSourceId, GroceriesId, LoanId);
        await database.ExecuteAsync(
            """
            INSERT INTO "SpendingTransactionDestinations" ("Id", "Amount", "CreditAccountId", "CreditPostedDate", "LocationId", "SpendingTransactionId") VALUES
                (1, '30', NULL, NULL, {1}, {0}), (2, '20', {2}, '2026-07-18', NULL, {0});
            INSERT INTO "SpendingTransactionDestinationFundAssignments" ("FundId", "Amount", "DestinationId") VALUES ({3}, '30', 1), ({4}, '20', 2);
            """, SpendingId, MarketId, LoanId, GroceriesId, DiningId);
        await database.ExecuteAsync(
            """
            INSERT INTO "IncomeTransactionIncomeDestinations" ("Id", "AccountId", "PostedDate", "Amount", "IncomeTransactionId") VALUES
                (1, {1}, '2026-07-19', '90', {0}), (2, {2}, NULL, '10', {0});
            INSERT INTO "IncomeTransactionIncomeDestinationFundAssignments" ("Amount", "FundId", "IncomeDestinationId") VALUES ('90', {3}, 1);
            INSERT INTO "IncomeTransactionIncomeLines" ("Description", "Amount", "IncomeTransactionId") VALUES ('Pay', '120', {0});
            INSERT INTO "IncomeTransactionIncomeDeductions" ("Description", "Amount", "IncomeTransactionId") VALUES ('Tax', '20', {0});
            """, IncomeId, CashId, LoanId, GroceriesId);
        await database.ExecuteAsync(
            """
            INSERT INTO "AccountTransactionDestinations" ("Id", "AccountTransactionId", "Amount", "CreditAccountId") VALUES (1, {0}, '25', {1})
            """, TransferId, CardId);
        await database.ExecuteAsync(
            """
            INSERT INTO "RefundTransactionSources" ("Id", "LocationId", "Amount", "RefundTransactionId") VALUES (1, {1}, '5', {0});
            INSERT INTO "RefundTransactionSourceFundAssignments" ("FundId", "Amount", "SourceId") VALUES ({2}, '5', 1);
            """, RefundId, MarketId, DiningId);
        await database.ExecuteAsync(
            "INSERT INTO \"FundTransactionDestinations\" (\"CreditFundId\", \"Amount\", \"FundTransactionId\") VALUES ({0}, '15', {1})", DiningId, FundTransferId);
    }

    private static async Task AssertSourceAsync(
        MigrationTestDatabase database, Guid transactionId, string kind, int type, Guid? accountId, string? postedDate, Guid? locationId) =>
        Assert.Equal(1m, await database.ScalarDecimalAsync(
            """
            SELECT COUNT(*) FROM "Transactions"
            WHERE "Id" = {0} AND "Kind" = {1} AND "Type" = {2}
                AND COALESCE("SourceAccountId", '') = {3} AND COALESCE("SourcePostedDate", '') = {4} AND COALESCE("SourceLocationId", '') = {5}
            """, transactionId, kind, type, OrEmpty(accountId), postedDate ?? "", OrEmpty(locationId)));

    private static async Task AssertDestinationAsync(
        MigrationTestDatabase database, Guid transactionId, Guid? accountId, string? postedDate, Guid? locationId, decimal amount, Guid? fundId) =>
        Assert.Equal(1m, await database.ScalarDecimalAsync(
            """
            SELECT COUNT(*) FROM "TransactionDestinations" AS destination
            LEFT JOIN "TransactionDestinationFundAssignments" AS assignment ON assignment."DestinationId" = destination."Id"
            WHERE destination."TransactionId" = {0}
                AND COALESCE(destination."AccountId", '') = {1} AND COALESCE(destination."PostedDate", '') = {2}
                AND COALESCE(destination."LocationId", '') = {3} AND CAST(destination."Amount" AS REAL) = CAST({4} AS REAL)
                AND COALESCE(assignment."FundId", '') = {5}
                AND (assignment."Id" IS NULL OR assignment."Amount" = destination."Amount")
            """, transactionId, OrEmpty(accountId), postedDate ?? "", OrEmpty(locationId), amount, OrEmpty(fundId)));

    private static object OrEmpty(Guid? id) => id is Guid value ? value : "";
}
