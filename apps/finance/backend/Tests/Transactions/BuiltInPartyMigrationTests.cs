using Microsoft.Data.Sqlite;

namespace Tests.Transactions;

/// <summary>
/// Covers the migration that replaces locations standing in for financial institutions with built-in parties, and corrects
/// a few transactions along with the balances that follow from them.
/// </summary>
public sealed class BuiltInPartyMigrationTests
{
    private const string PreviousMigration = "20261231193953_RemoveUserTables";
    private static readonly Guid PeriodId = new("00000000-0000-0000-0000-0000000000A1");
    private static readonly Guid LaterPeriodId = new("00000000-0000-0000-0000-0000000000A2");
    private static readonly Guid CheckingId = new("00000000-0000-0000-0000-0000000000B1");
    private static readonly Guid RetirementId = new("00000000-0000-0000-0000-0000000000B2");
    private static readonly Guid MortgageId = new("00000000-0000-0000-0000-0000000000B3");
    private static readonly Guid EscrowId = new("00000000-0000-0000-0000-0000000000B4");
    private static readonly Guid ElectricityId = new("00000000-0000-0000-0000-0000000000C1");
    private static readonly Guid GasId = new("00000000-0000-0000-0000-0000000000C2");
    private const string BankId = "E94235B1-736D-4F4E-AF52-7B078EFD3FF0";
    private const string BankWithGiftsId = "1F61B5C6-00F4-4D0C-9C3C-FA69AFDDC457";
    private const string BankWithProtectionId = "6257DE29-3739-4D24-A4F8-2FB2091B2BD3";
    private const string GiftsId = "45587BD2-A60A-46DF-AE0B-DDE7154D533B";
    private const string LenderId = "0E929F92-2B21-4481-AA05-A892ED82AE17";
    private static readonly Guid MovedId = new("963ADB20-E1B7-4794-BB3B-34AB77295573");
    private static readonly Guid RefundId = new("C4F107E0-5F95-4EB5-AEFD-F75203D314E4");

    /// <summary>
    /// Money from a location that stood in for an institution or for gifts comes from a built-in party, and the location goes away.
    /// </summary>
    [Theory]
    [InlineData(BankId, null, "10", "InterestOrDividends")]
    [InlineData(BankWithGiftsId, null, "0.25", "InterestOrDividends")]
    [InlineData(BankWithGiftsId, "Cash back", "10", "CashBack")]
    [InlineData(GiftsId, "For the kids", "10", "Gift")]
    public async Task MigrationReplacesStandInLocations(string location, string? note, string amount, string expected)
    {
        await using MigrationTestDatabase database = await CreateAsync();
        Guid locationId = await InsertLocationAsync(database, "Stand-in", location);
        Guid id = await InsertAsync(database, Guid.NewGuid(), 1, amount, note, type: 1, sourceLocationId: locationId, accountId: CheckingId);

        await database.MigrateAsync();

        Assert.Equal(1m, await database.ScalarDecimalAsync(
            "SELECT COUNT(*) FROM \"Transactions\" WHERE \"Id\" = {0} AND \"SourceBuiltInParty\" = {1} AND \"SourceLocationId\" IS NULL", id, expected));
        Assert.Equal(0m, await database.ScalarDecimalAsync("SELECT COUNT(*) FROM \"Locations\""));
    }

    /// <summary>
    /// The migration stops, names the transaction, and changes nothing when it can't tell what money was.
    /// </summary>
    [Theory]
    [InlineData(BankWithGiftsId)]
    [InlineData(BankWithProtectionId)]
    public async Task MigrationStopsAtMoneyThatItCannotIdentify(string location)
    {
        await using MigrationTestDatabase database = await CreateAsync();
        Guid locationId = await InsertLocationAsync(database, "Stand-in", location);
        Guid id = await InsertAsync(database, Guid.NewGuid(), 1, "10", "Something else", type: 1, sourceLocationId: locationId, accountId: CheckingId);

        SqliteException exception = await Assert.ThrowsAsync<SqliteException>(() => database.MigrateAsync());

        Assert.Contains("built_in_party_migration_found_unexpected_data", exception.Message, StringComparison.Ordinal);
        Assert.Contains(id.ToString(), exception.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(1m, await database.ScalarDecimalAsync("SELECT COUNT(*) FROM \"Transactions\" WHERE \"SourceLocationId\" = {0}", locationId));
    }

    /// <summary>
    /// Spending at a location that is about to be deleted stops the migration.
    /// </summary>
    [Fact]
    public async Task MigrationStopsAtSpendingAtStandInLocations()
    {
        await using MigrationTestDatabase database = await CreateAsync();
        Guid locationId = await InsertLocationAsync(database, "Stand-in", BankWithGiftsId);
        Guid id = await InsertAsync(database, Guid.NewGuid(), 1, "10", null, type: 0, sourceAccountId: CheckingId, locationId: locationId);

        SqliteException exception = await Assert.ThrowsAsync<SqliteException>(() => database.MigrateAsync());

        Assert.Contains($"Stand-in is still used by: {id}", exception.Message, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Adjustments for dividends and fees become transactions, while changes in market value stay adjustments.
    /// </summary>
    [Fact]
    public async Task MigrationTurnsStatementAdjustmentsIntoTransactions()
    {
        await using MigrationTestDatabase database = await CreateAsync();
        Guid dividends = await InsertAsync(database, Guid.NewGuid(), 1, "12.5", "Dividends", type: 5, adjustedAccountId: RetirementId);
        Guid fees = await InsertAsync(database, Guid.NewGuid(), 2, "-3.6", "Fees", type: 5, adjustedAccountId: RetirementId);
        Guid market = await InsertAsync(database, Guid.NewGuid(), 3, "-40", null, type: 5, adjustedAccountId: RetirementId);

        await database.MigrateAsync();

        Assert.Equal(1m, await database.ScalarDecimalAsync(
            """
            SELECT COUNT(*) FROM "Transactions" AS txn INNER JOIN "TransactionDestinations" AS destination ON destination."TransactionId" = txn."Id"
            WHERE txn."Id" = {0} AND txn."Kind" = 'Account' AND txn."Type" = 2 AND txn."SourceBuiltInParty" = 'InterestOrDividends'
                AND txn."BalanceAdjustment_AccountId" IS NULL AND txn."SourceAccountId" IS NULL
                AND destination."AccountId" = {1} AND destination."PostedDate" = txn."Date" AND destination."Amount" = '12.5'
            """, dividends, RetirementId));
        Assert.Equal(1m, await database.ScalarDecimalAsync(
            """
            SELECT COUNT(*) FROM "Transactions" AS txn INNER JOIN "TransactionDestinations" AS destination ON destination."TransactionId" = txn."Id"
            WHERE txn."Id" = {0} AND txn."Kind" = 'Account' AND txn."Type" = 2 AND txn."Amount" = '3.6'
                AND txn."SourceAccountId" = {1} AND txn."SourcePostedDate" = txn."Date"
                AND destination."BuiltInParty" = 'Fees' AND destination."AccountId" IS NULL AND destination."Amount" = '3.6'
            """, fees, RetirementId));
        Assert.Equal(1m, await database.ScalarDecimalAsync(
            "SELECT COUNT(*) FROM \"Transactions\" WHERE \"Id\" = {0} AND \"Type\" = 5 AND \"Amount\" = '-40'", market));
    }

    /// <summary>
    /// Mortgage interest and an escrow correction become adjustments, and the location keeps only mortgage insurance.
    /// </summary>
    [Fact]
    public async Task MigrationTurnsMortgageInterestIntoAdjustment()
    {
        await using MigrationTestDatabase database = await CreateAsync();
        Guid lender = await InsertLocationAsync(database, "Lender", LenderId);
        Guid city = await InsertLocationAsync(database, "City");
        Guid interest = await InsertAsync(database, Guid.NewGuid(), 1, "100", null, type: 2, sourceAccountId: MortgageId, locationId: lender);
        Guid insurance = await InsertAsync(database, Guid.NewGuid(), 2, "47", "PMI", type: 2, sourceAccountId: EscrowId, locationId: lender);
        Guid correction = await InsertAsync(
            database, new Guid("77D90541-8D33-4F9A-ACB4-53EDB15F1EDC"), 3, "30", null, type: 2, sourceAccountId: EscrowId, locationId: city);

        await database.MigrateAsync();

        await AssertAdjustmentAsync(interest, MortgageId, "100");
        await AssertAdjustmentAsync(correction, EscrowId, "-30");
        Assert.Equal(1m, await database.ScalarDecimalAsync(
            """
            SELECT COUNT(*) FROM "TransactionDestinations" AS destination INNER JOIN "Locations" AS location ON location."Id" = destination."LocationId"
            WHERE destination."TransactionId" = {0} AND location."Name" = 'Mortgage Insurance' AND location."NormalizedName" = 'MORTGAGE INSURANCE'
            """, insurance));

        async Task AssertAdjustmentAsync(Guid id, Guid accountId, string amount) => Assert.Equal(1m, await database.ScalarDecimalAsync(
            """
            SELECT COUNT(*) FROM "Transactions" AS txn
            WHERE txn."Id" = {0} AND txn."Kind" = 'BalanceAdjustment' AND txn."Type" = 5 AND txn."BalanceAdjustment_AccountId" = {1}
                AND txn."Amount" = {2} AND txn."SourceAccountId" IS NULL AND txn."SourcePostedDate" IS NULL
                AND NOT EXISTS (SELECT 1 FROM "TransactionDestinations" WHERE "TransactionId" = txn."Id")
            """, id, accountId, amount));
    }

    /// <summary>
    /// Moving a purchase to another fund corrects both funds' balances and spending from then on, including in later periods.
    /// </summary>
    [Fact]
    public async Task MigrationMovesPurchaseToAnotherFund()
    {
        await using MigrationTestDatabase database = await CreateAsync();
        Guid shop = await InsertLocationAsync(database, "Shop");
        await InsertSpendingAsync(Guid.NewGuid(), 1, GasId, "20", "80", "-20", "20");
        await InsertSpendingAsync(MovedId, 2, ElectricityId, "30", "170", "-30", "30");
        await InsertSpendingAsync(Guid.NewGuid(), 3, GasId, "5", "75", "-25", "25");
        await InsertSpendingAsync(Guid.NewGuid(), 4, ElectricityId, "10", "160", "-40", "40");
        await InsertPeriodAsync(PeriodId, "00000000-0000-0000-0000-0000000000D1", ("200", "160", "40"), ("100", "75", "25"));
        await InsertPeriodAsync(LaterPeriodId, "00000000-0000-0000-0000-0000000000D2", ("160", "160", "0"), ("75", "75", "0"));

        await database.MigrateAsync();

        await AssertHistoryAsync(GasId, 1, 80m, -20m, 20m);
        await AssertHistoryAsync(GasId, 2, 50m, -50m, 50m);
        await AssertHistoryAsync(GasId, 3, 45m, -55m, 55m);
        await AssertHistoryAsync(ElectricityId, 4, 190m, -10m, 10m);
        await AssertPeriodAsync(PeriodId, ElectricityId, 200m, 190m, 10m);
        await AssertPeriodAsync(PeriodId, GasId, 100m, 45m, 55m);
        await AssertPeriodAsync(LaterPeriodId, ElectricityId, 190m, 190m, 0m);
        await AssertPeriodAsync(LaterPeriodId, GasId, 45m, 45m, 0m);

        async Task InsertSpendingAsync(Guid id, int day, Guid fundId, string amount, string balance, string change, string spent)
        {
            _ = await InsertAsync(database, id, day, amount, null, type: 0, sourceAccountId: CheckingId, locationId: shop, fundId: fundId);
            await InsertHistoriesAsync(database, id, day, fundId, balance, change, "0", spent);
        }

        async Task InsertPeriodAsync(
            Guid periodId,
            string historyId,
            (string Opening, string Closing, string Spent) electricity,
            (string Opening, string Closing, string Spent) gas)
        {
            await database.ExecuteAsync(
                "INSERT INTO \"AccountingPeriodBalanceHistories\" (\"Id\", \"AccountingPeriodId\", \"OpeningBalance\", \"ClosingBalance\") VALUES ({0}, {1}, 0, 0)", new Guid(historyId), periodId);
            foreach ((Guid fundId, (string opening, string closing, string spent)) in new[] { (ElectricityId, electricity), (GasId, gas) })
            {
                await database.ExecuteAsync(
                    """
                    INSERT INTO "AccountingPeriodFundBalanceHistory" ("Id", "FundId", "AccountingPeriodId", "OpeningBalance", "ClosingBalance", "AccountingPeriodBalanceHistoryId")
                    VALUES ({0}, {1}, {2}, {3}, {4}, {5})
                    """, Guid.NewGuid(), fundId, periodId, opening, closing, new Guid(historyId));
                await InsertTotalsAsync(database, fundId, periodId, new Guid(historyId), "0", spent);
            }
        }

        async Task AssertHistoryAsync(Guid fundId, int day, decimal balance, decimal change, decimal spent)
        {
            string where = $"WHERE \"FundId\" = {{0}} AND \"Date\" = '2026-11-0{day}'";
            Assert.Equal(balance, await database.ScalarDecimalAsync($"SELECT \"PostedBalance\" FROM \"FundBalanceHistories\" {where}", fundId));
            Assert.Equal(change, await database.ScalarDecimalAsync($"SELECT \"AccountingPeriodBalanceChange\" FROM \"FundBalanceHistories\" {where}", fundId));
            Assert.Equal(spent, await database.ScalarDecimalAsync($"SELECT \"AmountSpent\" FROM \"FundGoalTotalsHistories\" {where}", fundId));
        }

        async Task AssertPeriodAsync(Guid periodId, Guid fundId, decimal opening, decimal closing, decimal spent)
        {
            const string where = "WHERE \"FundId\" = {0} AND \"AccountingPeriodId\" = {1}";
            Assert.Equal(opening, await database.ScalarDecimalAsync($"SELECT \"OpeningBalance\" FROM \"AccountingPeriodFundBalanceHistory\" {where}", fundId, periodId));
            Assert.Equal(closing, await database.ScalarDecimalAsync($"SELECT \"ClosingBalance\" FROM \"AccountingPeriodFundBalanceHistory\" {where}", fundId, periodId));
            Assert.Equal(spent, await database.ScalarDecimalAsync($"SELECT \"AmountSpent\" FROM \"AccountingPeriodFundGoalTotals\" {where}", fundId, periodId));
        }
    }

    /// <summary>
    /// Income that was really a refund takes away spending instead of counting as assigned, which leaves the fund's balance alone.
    /// </summary>
    [Fact]
    public async Task MigrationTurnsReimbursementIntoRefund()
    {
        await using MigrationTestDatabase database = await CreateAsync();
        Guid insurer = await InsertLocationAsync(database, "Insurer");
        _ = await InsertAsync(database, RefundId, 2, "99", null, type: 1, sourceLocationId: insurer, accountId: CheckingId, fundId: GasId);
        await InsertHistoriesAsync(database, RefundId, 2, GasId, "149", "49", "399", "440");
        var historyId = Guid.NewGuid();
        await database.ExecuteAsync(
            "INSERT INTO \"AccountingPeriodBalanceHistories\" (\"Id\", \"AccountingPeriodId\", \"OpeningBalance\", \"ClosingBalance\") VALUES ({0}, {1}, 0, 0)", historyId, PeriodId);
        await InsertTotalsAsync(database, GasId, PeriodId, historyId, "399", "440");

        await database.MigrateAsync();

        Assert.Equal(4m, await database.ScalarDecimalAsync("SELECT \"Type\" FROM \"Transactions\" WHERE \"Id\" = {0}", RefundId));
        Assert.Equal(149m, await database.ScalarDecimalAsync("SELECT \"PostedBalance\" FROM \"FundBalanceHistories\""));
        foreach (string table in new[] { "FundGoalTotalsHistories", "AccountingPeriodFundGoalTotals" })
        {
            Assert.Equal(300m, await database.ScalarDecimalAsync($"SELECT \"AmountAssigned\" FROM \"{table}\""));
            Assert.Equal(341m, await database.ScalarDecimalAsync($"SELECT \"AmountSpent\" FROM \"{table}\""));
        }
    }

    private static async Task<MigrationTestDatabase> CreateAsync()
    {
        MigrationTestDatabase database = await MigrationTestDatabase.CreateAsync(PreviousMigration);
        await database.ExecuteAsync(
            """
            INSERT INTO "AccountingPeriods" ("Id", "Year", "Month", "Name", "IsOpen") VALUES
                ({0}, 2026, 11, 'November 2026', 1), ({1}, 2026, 12, 'December 2026', 1)
            """, PeriodId, LaterPeriodId);
        await database.ExecuteAsync(
            """
            INSERT INTO "Accounts" ("Id", "Name", "Type", "OnboardedBalance", "IgnoresRecurringChargeSuggestions") VALUES
                ({0}, 'Checking', 'Standard', 0, 0), ({1}, '401k', 'Retirement', 0, 0), ({2}, 'Mortgage', 'Debt', 0, 0), ({3}, 'Escrow', 'Escrow', 0, 0)
            """, CheckingId, RetirementId, MortgageId, EscrowId);
        await database.ExecuteAsync(
            """
            INSERT INTO "Funds" ("Id", "Name", "Description", "OnboardedBalance") VALUES
                ({0}, 'Electricity', '', 200), ({1}, 'Gas', '', 100)
            """, ElectricityId, GasId);
        return database;
    }

    private static async Task<Guid> InsertLocationAsync(MigrationTestDatabase database, string name, string? knownId = null)
    {
        Guid id = knownId == null ? Guid.NewGuid() : new Guid(knownId);
        await database.ExecuteAsync("INSERT INTO \"Locations\" (\"Id\", \"Name\", \"NormalizedName\") VALUES ({0}, {1}, upper({1}))", id, name);
        return id;
    }

    private static async Task<Guid> InsertAsync(
        MigrationTestDatabase database,
        Guid id,
        int day,
        string amount,
        string? note,
        int type,
        Guid? sourceAccountId = null,
        Guid? sourceLocationId = null,
        Guid? accountId = null,
        Guid? locationId = null,
        Guid? adjustedAccountId = null,
        Guid? fundId = null)
    {
        string date = $"2026-11-0{day}";
        await database.ExecuteAsync(
            """
            INSERT INTO "Transactions" ("Id", "AccountingPeriodId", "Amount", "Date", "Note", "Sequence", "Kind", "Type",
                "SourceAccountId", "SourcePostedDate", "SourceLocationId", "BalanceAdjustment_AccountId")
            VALUES ({0}, {1}, {2}, {3}, NULLIF({4}, ''), 1, {5}, {6}, NULLIF({7}, ''), NULLIF({8}, ''), NULLIF({9}, ''), NULLIF({10}, ''))
            """,
            id, PeriodId, amount, date, note ?? "", adjustedAccountId == null ? "Account" : "BalanceAdjustment", type,
            ToText(sourceAccountId), sourceAccountId == null ? "" : date, ToText(sourceLocationId), ToText(adjustedAccountId));
        if (adjustedAccountId != null)
        {
            return id;
        }
        await database.ExecuteAsync(
            """
            INSERT INTO "TransactionDestinations" ("TransactionId", "AccountId", "PostedDate", "LocationId", "Amount")
            VALUES ({0}, NULLIF({1}, ''), NULLIF({2}, ''), NULLIF({3}, ''), {4})
            """, id, ToText(accountId), accountId == null ? "" : date, ToText(locationId), amount);
        if (fundId is Guid fund)
        {
            await database.ExecuteAsync(
                """
                INSERT INTO "TransactionDestinationFundAssignments" ("FundId", "Amount", "DestinationId")
                SELECT {0}, {1}, "Id" FROM "TransactionDestinations" WHERE "TransactionId" = {2}
                """, fund, amount, id);
        }
        return id;
    }

    private static async Task InsertHistoriesAsync(
        MigrationTestDatabase database, Guid transactionId, int day, Guid fundId, string balance, string change, string assigned, string spent)
    {
        string date = $"2026-11-0{day}";
        await database.ExecuteAsync(
            """
            INSERT INTO "FundBalanceHistories" ("Id", "FundId", "TransactionId", "AccountingPeriodId", "Date", "Sequence", "PostedBalance", "AccountingPeriodBalanceChange")
            VALUES ({0}, {1}, {2}, {3}, {4}, 1, {5}, {6})
            """, Guid.NewGuid(), fundId, transactionId, PeriodId, date, balance, change);
        await database.ExecuteAsync(
            """
            INSERT INTO "FundGoalTotalsHistories" ("Id", "FundId", "AccountingPeriodId", "TransactionId", "Date", "Sequence", "AmountAssigned", "AmountSpent", "AmountAssignedToExpectedContribution")
            VALUES ({0}, {1}, {2}, {3}, {4}, 1, {5}, {6}, 0)
            """, Guid.NewGuid(), fundId, PeriodId, transactionId, date, assigned, spent);
    }

    private static Task InsertTotalsAsync(
        MigrationTestDatabase database, Guid fundId, Guid periodId, Guid historyId, string assigned, string spent) => database.ExecuteAsync(
        """
        INSERT INTO "AccountingPeriodFundGoalTotals" ("Id", "FundId", "AccountingPeriodId", "AmountAssigned", "AmountSpent", "AmountAssignedToExpectedContribution", "AccountingPeriodBalanceHistoryId")
        VALUES ({0}, {1}, {2}, {3}, {4}, 0, {5})
        """, Guid.NewGuid(), fundId, periodId, assigned, spent, historyId);

    private static string ToText(Guid? id) => id?.ToString().ToUpperInvariant() ?? "";
}
