using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Data.Migrations
{
    /// <inheritdoc />
    public partial class AddBuiltInParties : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "SourceBuiltInParty",
                table: "Transactions",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BuiltInParty",
                table: "TransactionDestinations",
                type: "TEXT",
                nullable: true);

            // The rest corrects the one deployment's data, and finds nothing to change in any other database. Any problem fails
            // the migration, which then changes nothing.
            migrationBuilder.Sql("""
                CREATE TEMP TABLE "__Problems" ("Problem" TEXT NOT NULL);

                -- Locations that stood in for a financial institution or for gifts, by what was entered at them
                CREATE TEMP TABLE "__StandIns" ("Id" TEXT NOT NULL, "Role" TEXT NOT NULL);
                INSERT INTO "__StandIns" VALUES
                    ('1F61B5C6-00F4-4D0C-9C3C-FA69AFDDC457', 'InterestAndGifts'),
                    ('E94235B1-736D-4F4E-AF52-7B078EFD3FF0', 'Interest'),
                    ('B3617C65-D800-403F-8A60-504839EAF5CC', 'Interest'),
                    ('4E495DDE-7686-404A-B474-3B8F051BF565', 'Interest'),
                    ('45587BD2-A60A-46DF-AE0B-DDE7154D533B', 'Gifts'),
                    ('6257DE29-3739-4D24-A4F8-2FB2091B2BD3', 'InterestAndProtection'),
                    ('0E929F92-2B21-4481-AA05-A892ED82AE17', 'Lender');

                -- Money from those locations
                CREATE TEMP TABLE "__BuiltInSources" ("TransactionId" TEXT NOT NULL, "Location" TEXT NOT NULL, "Party" TEXT NULL);
                INSERT INTO "__BuiltInSources"
                SELECT txn."Id", location."Name", CASE
                    WHEN standIn."Role" = 'Gifts' THEN 'Gift'
                    WHEN txn."Note" LIKE '%cash back%' THEN 'CashBack'
                    -- Gifts that were entered as coming from the bank they were deposited at
                    WHEN txn."Id" IN ('84DCCDEA-A01D-4DB2-960D-7AD7AB4E6096', 'B2E9D013-B516-4393-AC3B-324991F5AB33', '4A14BAB4-D7C7-4206-8BC0-E29DD3A04DC9') THEN 'Gift'
                    WHEN txn."Note" LIKE 'interest%' OR txn."Note" LIKE 'dividend%' OR txn."Note" LIKE '%capital gain%' THEN 'InterestOrDividends'
                    -- One also stood in for gifts, so only its tiny amounts are interest without a note saying so
                    WHEN txn."Note" IS NULL
                        AND (standIn."Role" = 'Interest'
                            OR (standIn."Role" = 'InterestAndGifts' AND CAST(txn."Amount" AS REAL) < 1)) THEN 'InterestOrDividends'
                    END
                FROM "Transactions" AS txn
                INNER JOIN "Locations" AS location ON location."Id" = txn."SourceLocationId"
                INNER JOIN "__StandIns" AS standIn ON standIn."Id" = location."Id" AND standIn."Role" <> 'Lender'
                WHERE NOT (standIn."Role" = 'InterestAndProtection' AND IFNULL(txn."Note", '') LIKE '%identity theft%');

                INSERT INTO "__Problems"
                SELECT 'Cannot tell what the money from ' || source."Location" || ' on ' || txn."Date" || ' is: ' || txn."Id"
                FROM "__BuiltInSources" AS source
                INNER JOIN "Transactions" AS txn ON txn."Id" = source."TransactionId"
                WHERE source."Party" IS NULL
                    OR txn."Type" NOT IN (1, 2)
                    OR (source."Party" = 'InterestOrDividends' AND EXISTS (
                        SELECT 1 FROM "TransactionDestinations" AS destination
                        INNER JOIN "Accounts" AS account ON account."Id" = destination."AccountId"
                        WHERE destination."TransactionId" = txn."Id" AND account."Type" IN ('Debt', 'CreditCard')));

                UPDATE "Transactions" AS txn
                SET "SourceBuiltInParty" = source."Party", "SourceLocationId" = NULL
                FROM "__BuiltInSources" AS source
                WHERE source."TransactionId" = txn."Id" AND source."Party" IS NOT NULL;

                -- Interest, dividends, and fees that were on a statement, but that an earlier migration turned into balance
                -- adjustments. An adjustment is posted on its own date, so the account's balances stay the same.
                CREATE TEMP TABLE "__StatementAdjustments" ("TransactionId" TEXT NOT NULL, "AccountId" TEXT NOT NULL, "Date" TEXT NOT NULL, "Amount" TEXT NOT NULL, "IsFee" INTEGER NOT NULL);
                INSERT INTO "__StatementAdjustments"
                SELECT txn."Id", account."Id", txn."Date", LTRIM(txn."Amount", '-'), txn."Note" = 'Fees'
                FROM "Transactions" AS txn
                INNER JOIN "Accounts" AS account ON account."Id" = txn."BalanceAdjustment_AccountId"
                WHERE txn."Kind" = 'BalanceAdjustment'
                    AND account."Type" IN ('Investment', 'Retirement')
                    AND ((txn."Note" IN ('Interest', 'Dividend', 'Dividends') AND CAST(txn."Amount" AS REAL) > 0)
                        OR (txn."Note" = 'Fees' AND CAST(txn."Amount" AS REAL) < 0));

                UPDATE "Transactions" AS txn
                SET "Kind" = 'Account',
                    "Type" = 2,
                    "Amount" = adjustment."Amount",
                    "BalanceAdjustment_AccountId" = NULL,
                    "SourceBuiltInParty" = CASE WHEN adjustment."IsFee" THEN NULL ELSE 'InterestOrDividends' END,
                    "SourceAccountId" = CASE WHEN adjustment."IsFee" THEN adjustment."AccountId" END,
                    "SourcePostedDate" = CASE WHEN adjustment."IsFee" THEN adjustment."Date" END
                FROM "__StatementAdjustments" AS adjustment
                WHERE adjustment."TransactionId" = txn."Id";

                INSERT INTO "TransactionDestinations" ("TransactionId", "AccountId", "PostedDate", "BuiltInParty", "Amount")
                SELECT "TransactionId",
                    CASE WHEN "IsFee" THEN NULL ELSE "AccountId" END,
                    CASE WHEN "IsFee" THEN NULL ELSE "Date" END,
                    CASE WHEN "IsFee" THEN 'Fees' END,
                    "Amount"
                FROM "__StatementAdjustments";

                -- Mortgage interest and an escrow correction that were entered as payments, but are balance adjustments. Money
                -- leaving a debt account raises what is owed, and money leaving an escrow account lowers its balance.
                CREATE TEMP TABLE "__Adjustments" ("TransactionId" TEXT NOT NULL, "AccountId" TEXT NOT NULL, "IsDecrease" INTEGER NOT NULL);
                INSERT INTO "__Adjustments"
                SELECT txn."Id", account."Id", account."Type" = 'Escrow'
                FROM "Transactions" AS txn
                INNER JOIN "Accounts" AS account ON account."Id" = txn."SourceAccountId"
                INNER JOIN "TransactionDestinations" AS destination ON destination."TransactionId" = txn."Id"
                INNER JOIN "Locations" AS location ON location."Id" = destination."LocationId"
                WHERE (account."Type" = 'Debt' AND location."Id" = (SELECT "Id" FROM "__StandIns" WHERE "Role" = 'Lender'))
                    OR (account."Type" = 'Escrow' AND txn."Id" = '77D90541-8D33-4F9A-ACB4-53EDB15F1EDC');

                INSERT INTO "__Problems"
                SELECT 'Cannot become a balance adjustment: ' || txn."Id"
                FROM "__Adjustments" AS adjustment
                INNER JOIN "Transactions" AS txn ON txn."Id" = adjustment."TransactionId"
                WHERE txn."SourcePostedDate" IS NOT txn."Date"
                    OR (SELECT COUNT(*) FROM "TransactionDestinations" WHERE "TransactionId" = txn."Id") <> 1;

                DELETE FROM "TransactionDestinations" WHERE "TransactionId" IN (SELECT "TransactionId" FROM "__Adjustments");

                UPDATE "Transactions" AS txn
                SET "Kind" = 'BalanceAdjustment',
                    "Type" = 5,
                    "Amount" = CASE WHEN adjustment."IsDecrease" THEN '-' ELSE '' END || txn."Amount",
                    "BalanceAdjustment_AccountId" = adjustment."AccountId",
                    "SourceAccountId" = NULL,
                    "SourcePostedDate" = NULL
                FROM "__Adjustments" AS adjustment
                WHERE adjustment."TransactionId" = txn."Id";

                -- One transaction was entered with the wrong location
                INSERT INTO "__Problems"
                SELECT 'The right location does not exist for: ' || "Id"
                FROM "Transactions"
                WHERE "Id" = 'B6366AE5-FABD-44CB-AE0D-3048918848DF'
                    AND NOT EXISTS (SELECT 1 FROM "Locations" WHERE "Id" = '2930F60B-8306-4F9D-928F-6703DAE9863D');

                UPDATE "Transactions" AS txn
                SET "SourceLocationId" = '2930F60B-8306-4F9D-928F-6703DAE9863D'
                WHERE txn."Id" = 'B6366AE5-FABD-44CB-AE0D-3048918848DF';

                -- A reimbursement that was entered as unplanned income is a refund, which undoes spending instead of counting as
                -- money assigned to the fund. The fund's balance is the same either way.
                CREATE TEMP TABLE "__Refunds" ("TransactionId" TEXT NOT NULL);
                INSERT INTO "__Refunds"
                SELECT "Id" FROM "Transactions" WHERE "Id" = 'C4F107E0-5F95-4EB5-AEFD-F75203D314E4' AND "Type" = 1;

                INSERT INTO "__Problems"
                SELECT 'Cannot become a refund: ' || txn."Id"
                FROM "__Refunds" AS refund
                INNER JOIN "Transactions" AS txn ON txn."Id" = refund."TransactionId"
                WHERE txn."ExpectedIncomeSourceId" IS NOT NULL
                    OR EXISTS (SELECT 1 FROM "TransactionIncomeLines" WHERE "TransactionId" = txn."Id")
                    OR EXISTS (
                        SELECT 1 FROM "TransactionDestinations" AS destination
                        LEFT JOIN "TransactionDestinationFundAssignments" AS assignment ON assignment."DestinationId" = destination."Id"
                        LEFT JOIN "Funds" AS fund ON fund."Id" = assignment."FundId"
                        WHERE destination."TransactionId" = txn."Id"
                            AND (destination."PostedDate" IS NULL OR fund."Id" IS NULL OR fund."Name" = 'Unassigned'));

                UPDATE "Transactions" SET "Type" = 4 WHERE "Id" IN (SELECT "TransactionId" FROM "__Refunds");

                CREATE TEMP TABLE "__RefundedFunds" ("FundId" TEXT NOT NULL, "AccountingPeriodId" TEXT NOT NULL, "Date" TEXT NOT NULL, "Sequence" INTEGER NOT NULL, "Amount" REAL NOT NULL);
                INSERT INTO "__RefundedFunds"
                SELECT assignment."FundId", txn."AccountingPeriodId", txn."Date", txn."Sequence", SUM(CAST(assignment."Amount" AS REAL))
                FROM "__Refunds" AS refund
                INNER JOIN "Transactions" AS txn ON txn."Id" = refund."TransactionId"
                INNER JOIN "TransactionDestinations" AS destination ON destination."TransactionId" = txn."Id"
                INNER JOIN "TransactionDestinationFundAssignments" AS assignment ON assignment."DestinationId" = destination."Id"
                GROUP BY txn."Id", assignment."FundId";

                UPDATE "FundGoalTotalsHistories" AS history
                SET "AmountAssigned" = CAST(ROUND(CAST("AmountAssigned" AS REAL) - change."Amount", 2) AS TEXT),
                    "AmountSpent" = CAST(ROUND(CAST("AmountSpent" AS REAL) - change."Amount", 2) AS TEXT)
                FROM (
                    SELECT later."Id", SUM(refunded."Amount") AS "Amount"
                    FROM "FundGoalTotalsHistories" AS later
                    INNER JOIN "__RefundedFunds" AS refunded ON refunded."FundId" = later."FundId"
                        AND refunded."AccountingPeriodId" = later."AccountingPeriodId"
                        AND (later."Date", later."Sequence") >= (refunded."Date", refunded."Sequence")
                    GROUP BY later."Id") AS change
                WHERE change."Id" = history."Id";

                UPDATE "AccountingPeriodFundGoalTotals" AS totals
                SET "AmountAssigned" = CAST(ROUND(CAST("AmountAssigned" AS REAL) - change."Amount", 2) AS TEXT),
                    "AmountSpent" = CAST(ROUND(CAST("AmountSpent" AS REAL) - change."Amount", 2) AS TEXT)
                FROM (
                    SELECT "FundId", "AccountingPeriodId", SUM("Amount") AS "Amount"
                    FROM "__RefundedFunds"
                    GROUP BY "FundId", "AccountingPeriodId") AS change
                WHERE change."FundId" = totals."FundId" AND change."AccountingPeriodId" = totals."AccountingPeriodId";

                -- One gas purchase was spent from the Electricity fund. It moves to Gas along with its place in both funds'
                -- histories, which changes every balance after it.
                CREATE TEMP TABLE "__FundMove" ("TransactionId" TEXT NOT NULL, "AccountingPeriodId" TEXT NOT NULL, "FromFundId" TEXT NOT NULL, "ToFundId" TEXT NOT NULL,
                    "Amount" REAL NOT NULL, "Date" TEXT NOT NULL, "Sequence" INTEGER NOT NULL, "PostedDate" TEXT NULL, "PostedSequence" INTEGER NULL);
                INSERT INTO "__FundMove"
                SELECT txn."Id", txn."AccountingPeriodId", electricity."Id", gas."Id", CAST(assignment."Amount" AS REAL), txn."Date", txn."Sequence", history."Date", history."Sequence"
                FROM "Transactions" AS txn
                INNER JOIN "TransactionDestinations" AS destination ON destination."TransactionId" = txn."Id"
                INNER JOIN "TransactionDestinationFundAssignments" AS assignment ON assignment."DestinationId" = destination."Id"
                INNER JOIN "Funds" AS electricity ON electricity."Id" = assignment."FundId" AND electricity."Name" = 'Electricity'
                INNER JOIN "Funds" AS gas ON gas."Name" = 'Gas'
                LEFT JOIN "FundBalanceHistories" AS history ON history."TransactionId" = txn."Id" AND history."FundId" = electricity."Id"
                WHERE txn."Id" = '963ADB20-E1B7-4794-BB3B-34AB77295573';

                INSERT INTO "__Problems"
                SELECT 'Cannot move to the Gas fund: ' || "TransactionId"
                FROM "__FundMove"
                WHERE "PostedDate" IS NULL
                    OR (SELECT COUNT(*) FROM "__FundMove") <> 1
                    OR NOT EXISTS (SELECT 1 FROM "FundGoalTotalsHistories" WHERE "TransactionId" = "__FundMove"."TransactionId" AND "FundId" = "FromFundId");

                UPDATE "TransactionDestinationFundAssignments"
                SET "FundId" = (SELECT "ToFundId" FROM "__FundMove")
                WHERE "DestinationId" IN (
                    SELECT destination."Id" FROM "TransactionDestinations" AS destination
                    INNER JOIN "__FundMove" AS move ON move."TransactionId" = destination."TransactionId");

                UPDATE "FundBalanceHistories" AS history
                SET "PostedBalance" = CAST(ROUND(CAST("PostedBalance" AS REAL) + move."Amount", 2) AS TEXT),
                    "AccountingPeriodBalanceChange" = CASE WHEN history."AccountingPeriodId" = move."AccountingPeriodId"
                        THEN CAST(ROUND(CAST("AccountingPeriodBalanceChange" AS REAL) + move."Amount", 2) AS TEXT)
                        ELSE "AccountingPeriodBalanceChange" END
                FROM "__FundMove" AS move
                WHERE history."FundId" = move."FromFundId"
                    AND (history."Date", history."Sequence") > (move."PostedDate", move."PostedSequence");

                UPDATE "FundBalanceHistories" AS history
                SET "PostedBalance" = CAST(ROUND(CAST("PostedBalance" AS REAL) - move."Amount", 2) AS TEXT),
                    "AccountingPeriodBalanceChange" = CASE WHEN history."AccountingPeriodId" = move."AccountingPeriodId"
                        THEN CAST(ROUND(CAST("AccountingPeriodBalanceChange" AS REAL) - move."Amount", 2) AS TEXT)
                        ELSE "AccountingPeriodBalanceChange" END
                FROM "__FundMove" AS move
                WHERE history."FundId" = move."ToFundId" AND history."Date" > move."PostedDate";

                -- It comes after anything else that Gas has on the same date
                UPDATE "FundBalanceHistories" AS history
                SET "FundId" = move."ToFundId",
                    "Sequence" = 1 + IFNULL((
                        SELECT MAX(same."Sequence") FROM "FundBalanceHistories" AS same
                        WHERE same."FundId" = move."ToFundId" AND same."Date" = move."PostedDate"), 0),
                    "PostedBalance" = CAST(ROUND(IFNULL((
                        SELECT CAST(earlier."PostedBalance" AS REAL) FROM "FundBalanceHistories" AS earlier
                        WHERE earlier."FundId" = move."ToFundId" AND earlier."Date" <= move."PostedDate"
                        ORDER BY earlier."Date" DESC, earlier."Sequence" DESC LIMIT 1),
                        (SELECT CAST(IFNULL("OnboardedBalance", '0') AS REAL) FROM "Funds" WHERE "Id" = move."ToFundId")) - move."Amount", 2) AS TEXT),
                    "AccountingPeriodBalanceChange" = CAST(ROUND(IFNULL((
                        SELECT CAST(earlier."AccountingPeriodBalanceChange" AS REAL) FROM "FundBalanceHistories" AS earlier
                        WHERE earlier."FundId" = move."ToFundId" AND earlier."AccountingPeriodId" = move."AccountingPeriodId" AND earlier."Date" <= move."PostedDate"
                        ORDER BY earlier."Date" DESC, earlier."Sequence" DESC LIMIT 1), 0) - move."Amount", 2) AS TEXT)
                FROM "__FundMove" AS move
                WHERE history."TransactionId" = move."TransactionId" AND history."FundId" = move."FromFundId";

                UPDATE "FundGoalTotalsHistories" AS history
                SET "AmountSpent" = CAST(ROUND(CAST("AmountSpent" AS REAL) + CASE WHEN history."FundId" = move."ToFundId" THEN move."Amount" ELSE -move."Amount" END, 2) AS TEXT)
                FROM "__FundMove" AS move
                WHERE history."FundId" IN (move."FromFundId", move."ToFundId")
                    AND history."AccountingPeriodId" = move."AccountingPeriodId"
                    AND (history."Date", history."Sequence") > (move."Date", move."Sequence");

                UPDATE "FundGoalTotalsHistories" AS history
                SET "FundId" = move."ToFundId",
                    "AmountAssigned" = IFNULL(earlier."AmountAssigned", '0.0'),
                    "AmountAssignedToExpectedContribution" = IFNULL(earlier."AmountAssignedToExpectedContribution", '0.0'),
                    "AmountSpent" = CAST(ROUND(IFNULL(CAST(earlier."AmountSpent" AS REAL), 0) + move."Amount", 2) AS TEXT)
                FROM "__FundMove" AS move
                LEFT JOIN "FundGoalTotalsHistories" AS earlier ON earlier."Id" = (
                    SELECT candidate."Id" FROM "FundGoalTotalsHistories" AS candidate
                    WHERE candidate."FundId" = move."ToFundId"
                        AND candidate."AccountingPeriodId" = move."AccountingPeriodId"
                        AND (candidate."Date", candidate."Sequence") < (move."Date", move."Sequence")
                    ORDER BY candidate."Date" DESC, candidate."Sequence" DESC LIMIT 1)
                WHERE history."TransactionId" = move."TransactionId" AND history."FundId" = move."FromFundId";

                UPDATE "AccountingPeriodFundGoalTotals" AS totals
                SET "AmountSpent" = CAST(ROUND(CAST("AmountSpent" AS REAL) + CASE WHEN totals."FundId" = move."ToFundId" THEN move."Amount" ELSE -move."Amount" END, 2) AS TEXT)
                FROM "__FundMove" AS move
                WHERE totals."FundId" IN (move."FromFundId", move."ToFundId") AND totals."AccountingPeriodId" = move."AccountingPeriodId";

                UPDATE "AccountingPeriodFundBalanceHistory" AS balance
                SET "ClosingBalance" = CAST(ROUND(CAST("ClosingBalance" AS REAL) + change."Amount", 2) AS TEXT),
                    "OpeningBalance" = CASE WHEN change."IsLater"
                        THEN CAST(ROUND(CAST("OpeningBalance" AS REAL) + change."Amount", 2) AS TEXT)
                        ELSE "OpeningBalance" END
                FROM (
                    SELECT affected."Id",
                        CASE WHEN affected."FundId" = move."ToFundId" THEN -move."Amount" ELSE move."Amount" END AS "Amount",
                        period."Id" <> moved."Id" AS "IsLater"
                    FROM "__FundMove" AS move
                    INNER JOIN "AccountingPeriods" AS moved ON moved."Id" = move."AccountingPeriodId"
                    INNER JOIN "AccountingPeriods" AS period ON (period."Year", period."Month") >= (moved."Year", moved."Month")
                    INNER JOIN "AccountingPeriodFundBalanceHistory" AS affected ON affected."AccountingPeriodId" = period."Id"
                        AND affected."FundId" IN (move."FromFundId", move."ToFundId")) AS change
                WHERE change."Id" = balance."Id";

                -- A note that was entered by mistake
                UPDATE "Transactions" SET "Note" = NULL
                WHERE "Id" = '8A90F1D1-B59B-416F-803D-A1978196B385' AND "Note" = 'Interest';

                -- What is left at these two locations is what the money was really for
                INSERT INTO "__Problems"
                SELECT 'Is not identity theft protection: ' || txn."Id"
                FROM "Transactions" AS txn
                INNER JOIN "TransactionDestinations" AS destination ON destination."TransactionId" = txn."Id"
                INNER JOIN "Locations" AS location ON location."Id" = destination."LocationId"
                WHERE location."Id" = (SELECT "Id" FROM "__StandIns" WHERE "Role" = 'InterestAndProtection') AND IFNULL(txn."Note", '') NOT LIKE '%identity theft%'
                UNION ALL
                SELECT 'Is not mortgage insurance: ' || txn."Id"
                FROM "Transactions" AS txn
                INNER JOIN "TransactionDestinations" AS destination ON destination."TransactionId" = txn."Id"
                INNER JOIN "Locations" AS location ON location."Id" = destination."LocationId"
                WHERE location."Id" = (SELECT "Id" FROM "__StandIns" WHERE "Role" = 'Lender')
                    AND IFNULL(txn."Note", '') NOT LIKE '%mortgage insurance%' AND IFNULL(txn."Note", '') <> 'PMI'
                UNION ALL
                SELECT 'Is money from a mortgage lender: ' || txn."Id"
                FROM "Transactions" AS txn
                INNER JOIN "Locations" AS location ON location."Id" = txn."SourceLocationId"
                WHERE location."Id" = (SELECT "Id" FROM "__StandIns" WHERE "Role" = 'Lender');

                UPDATE "Locations" SET "Name" = 'Identity Theft Protection', "NormalizedName" = 'IDENTITY THEFT PROTECTION' WHERE "Id" = (SELECT "Id" FROM "__StandIns" WHERE "Role" = 'InterestAndProtection');
                UPDATE "Locations" SET "Name" = 'Mortgage Insurance', "NormalizedName" = 'MORTGAGE INSURANCE' WHERE "Id" = (SELECT "Id" FROM "__StandIns" WHERE "Role" = 'Lender');

                INSERT INTO "__Problems"
                SELECT location."Name" || ' is still used by: ' || used."Id"
                FROM "Locations" AS location
                INNER JOIN (
                    SELECT "TransactionId" AS "Id", "LocationId" FROM "TransactionDestinations"
                    UNION ALL
                    SELECT "RecurringChargeId", "LocationId" FROM "RecurringChargeDestinations") AS used ON used."LocationId" = location."Id"
                WHERE location."Id" IN (SELECT "Id" FROM "__StandIns" WHERE "Role" IN ('InterestAndGifts', 'Interest', 'Gifts'));

                -- SQLite can only raise fixed messages, but it repeats an invalid JSON path in its error
                INSERT INTO "__Problems"
                SELECT json_extract('{}', 'built_in_party_migration_found_unexpected_data: ' || GROUP_CONCAT("Problem", '; '))
                FROM "__Problems"
                HAVING COUNT(*) > 0;

                DELETE FROM "Locations" WHERE "Id" IN (SELECT "Id" FROM "__StandIns" WHERE "Role" IN ('InterestAndGifts', 'Interest', 'Gifts'));

                DROP TABLE "__FundMove";
                DROP TABLE "__RefundedFunds";
                DROP TABLE "__Refunds";
                DROP TABLE "__Adjustments";
                DROP TABLE "__StatementAdjustments";
                DROP TABLE "__BuiltInSources";
                DROP TABLE "__StandIns";
                DROP TABLE "__Problems";
                """);
        }

        /// <inheritdoc />
        /// <remarks>
        /// The data corrections are not reversed, and built-in parties are lost.
        /// </remarks>
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "SourceBuiltInParty",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "BuiltInParty",
                table: "TransactionDestinations");
        }
    }
}
