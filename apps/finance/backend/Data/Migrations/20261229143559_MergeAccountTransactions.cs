using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Data.Migrations
{
    /// <inheritdoc />
    public partial class MergeAccountTransactions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "SpendingTransaction_DebitPostedDate",
                table: "Transactions",
                newName: "SourcePostedDate");

            migrationBuilder.RenameColumn(
                name: "SpendingTransaction_DebitAccountId",
                table: "Transactions",
                newName: "SourceAccountId");

            migrationBuilder.RenameColumn(
                name: "IncomeTransaction_SourceLocationId",
                table: "Transactions",
                newName: "SourceLocationId");

            migrationBuilder.RenameColumn(
                name: "IncomeTransaction_ExpectedIncomeSourceId",
                table: "Transactions",
                newName: "ExpectedIncomeSourceId");

            migrationBuilder.RenameIndex(
                name: "IX_Transactions_SpendingTransaction_DebitAccountId",
                table: "Transactions",
                newName: "IX_Transactions_SourceAccountId");

            migrationBuilder.RenameIndex(
                name: "IX_Transactions_IncomeTransaction_SourceLocationId",
                table: "Transactions",
                newName: "IX_Transactions_SourceLocationId");

            migrationBuilder.AddColumn<string>(
                name: "Kind",
                table: "Transactions",
                type: "TEXT",
                maxLength: 21,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "TransactionDestinations",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    AccountId = table.Column<Guid>(type: "TEXT", nullable: true),
                    PostedDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    LocationId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Amount = table.Column<decimal>(type: "TEXT", nullable: false),
                    TransactionId = table.Column<Guid>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TransactionDestinations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TransactionDestinations_Accounts_AccountId",
                        column: x => x.AccountId,
                        principalTable: "Accounts",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_TransactionDestinations_Locations_LocationId",
                        column: x => x.LocationId,
                        principalTable: "Locations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_TransactionDestinations_Transactions_TransactionId",
                        column: x => x.TransactionId,
                        principalTable: "Transactions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "TransactionIncomeDeductions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    Description = table.Column<string>(type: "TEXT", nullable: false),
                    Amount = table.Column<decimal>(type: "TEXT", nullable: false),
                    TransactionId = table.Column<Guid>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TransactionIncomeDeductions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TransactionIncomeDeductions_Transactions_TransactionId",
                        column: x => x.TransactionId,
                        principalTable: "Transactions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "TransactionIncomeLines",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    Description = table.Column<string>(type: "TEXT", nullable: false),
                    Amount = table.Column<decimal>(type: "TEXT", nullable: false),
                    TransactionId = table.Column<Guid>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TransactionIncomeLines", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TransactionIncomeLines_Transactions_TransactionId",
                        column: x => x.TransactionId,
                        principalTable: "Transactions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "TransactionDestinationFundAssignments",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    FundId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Amount = table.Column<decimal>(type: "TEXT", nullable: false),
                    DestinationId = table.Column<int>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TransactionDestinationFundAssignments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TransactionDestinationFundAssignments_TransactionDestinations_DestinationId",
                        column: x => x.DestinationId,
                        principalTable: "TransactionDestinations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_TransactionDestinationFundAssignments_DestinationId",
                table: "TransactionDestinationFundAssignments",
                column: "DestinationId");

            migrationBuilder.CreateIndex(
                name: "IX_TransactionDestinations_AccountId",
                table: "TransactionDestinations",
                column: "AccountId");

            migrationBuilder.CreateIndex(
                name: "IX_TransactionDestinations_LocationId",
                table: "TransactionDestinations",
                column: "LocationId");

            migrationBuilder.CreateIndex(
                name: "IX_TransactionDestinations_TransactionId",
                table: "TransactionDestinations",
                column: "TransactionId");

            migrationBuilder.CreateIndex(
                name: "IX_TransactionIncomeDeductions_TransactionId",
                table: "TransactionIncomeDeductions",
                column: "TransactionId");

            migrationBuilder.CreateIndex(
                name: "IX_TransactionIncomeLines_TransactionId",
                table: "TransactionIncomeLines",
                column: "TransactionId");

            // Every check runs before anything is dropped, and any row inserted here fails the migration
            migrationBuilder.Sql("""
                -- Collects every problem so that one failure can name all of the transactions to fix
                CREATE TEMP TABLE "__UnexpectedTransactionData" ("Problem" TEXT NOT NULL);

                -- An Account Transaction has one source, and its refunds post their funds with the account the money arrives in
                -- instead of the account it leaves, so both have to agree on whether the funds have been posted
                INSERT INTO "__UnexpectedTransactionData"
                SELECT 'Refund does not come from exactly one account or location: ' || txn."Id"
                FROM "Transactions" AS txn
                WHERE txn."Type" = 4
                    AND ((SELECT COUNT(*) FROM "RefundTransactionSources" WHERE "RefundTransactionId" = txn."Id") <> 1
                        OR EXISTS (SELECT 1 FROM "RefundTransactionSources" AS source
                            WHERE source."RefundTransactionId" = txn."Id"
                                AND ((source."AccountId" IS NULL) = (source."LocationId" IS NULL)
                                    OR (source."AccountId" IS NULL AND source."PostedDate" IS NOT NULL)
                                    OR ABS(source."Amount" - txn."Amount") > 0.001)));

                INSERT INTO "__UnexpectedTransactionData"
                SELECT 'Refund is posted to only one of its accounts, so post or unpost both before upgrading: ' || txn."Id"
                FROM "Transactions" AS txn
                INNER JOIN "RefundTransactionSources" AS source ON source."RefundTransactionId" = txn."Id"
                WHERE source."AccountId" IS NOT NULL
                    AND (source."PostedDate" IS NULL) <> (txn."RefundTransaction_DestinationPostedDate" IS NULL);

                -- Moves the fund balances of refunds whose accounts posted on different dates to the date the money arrived
                CREATE TEMP TABLE "__MovedFundHistories" AS
                SELECT history."Id",
                    history."FundId",
                    txn."RefundTransaction_DestinationPostedDate" AS "Date",
                    COALESCE((SELECT MAX(existing."Sequence") FROM "FundBalanceHistories" AS existing
                        WHERE existing."FundId" = history."FundId" AND existing."Date" = txn."RefundTransaction_DestinationPostedDate"), 0)
                        + ROW_NUMBER() OVER (
                            PARTITION BY history."FundId", txn."RefundTransaction_DestinationPostedDate"
                            ORDER BY history."Date", history."Sequence") AS "Sequence"
                FROM "FundBalanceHistories" AS history
                INNER JOIN "Transactions" AS txn ON txn."Id" = history."TransactionId"
                INNER JOIN "RefundTransactionSources" AS source ON source."RefundTransactionId" = txn."Id"
                WHERE source."AccountId" IS NOT NULL
                    AND source."PostedDate" <> txn."RefundTransaction_DestinationPostedDate";

                CREATE TEMP TABLE "__FundHistoryChanges" AS
                SELECT history."Id",
                    COALESCE(fund."OnboardedBalance", 0) AS "OnboardedBalance",
                    history."PostedBalance" - LAG(history."PostedBalance", 1, COALESCE(fund."OnboardedBalance", 0)) OVER (
                        PARTITION BY history."FundId" ORDER BY history."Date", history."Sequence") AS "Change"
                FROM "FundBalanceHistories" AS history
                INNER JOIN "Funds" AS fund ON fund."Id" = history."FundId"
                WHERE history."FundId" IN (SELECT "FundId" FROM "__MovedFundHistories");

                UPDATE "FundBalanceHistories" AS history
                SET "Date" = moved."Date", "Sequence" = moved."Sequence"
                FROM "__MovedFundHistories" AS moved
                WHERE moved."Id" = history."Id";

                UPDATE "FundBalanceHistories" AS history
                SET "PostedBalance" = CAST(ROUND(rebuilt."PostedBalance", 2) AS TEXT),
                    "AccountingPeriodBalanceChange" = CAST(ROUND(rebuilt."AccountingPeriodBalanceChange", 2) AS TEXT)
                FROM (
                    SELECT change."Id",
                        change."OnboardedBalance" + SUM(change."Change") OVER (
                            PARTITION BY moved."FundId" ORDER BY moved."Date", moved."Sequence"
                            ROWS UNBOUNDED PRECEDING) AS "PostedBalance",
                        SUM(change."Change") OVER (
                            PARTITION BY moved."FundId", moved."AccountingPeriodId" ORDER BY moved."Date", moved."Sequence"
                            ROWS UNBOUNDED PRECEDING) AS "AccountingPeriodBalanceChange"
                    FROM "__FundHistoryChanges" AS change
                    INNER JOIN "FundBalanceHistories" AS moved ON moved."Id" = change."Id") AS rebuilt
                WHERE rebuilt."Id" = history."Id";

                DROP TABLE "__MovedFundHistories";
                DROP TABLE "__FundHistoryChanges";

                -- Collects every destination so that each one has its new ID before its fund assignments are copied
                CREATE TEMP TABLE "__Destinations" (
                    "NewId" INTEGER PRIMARY KEY AUTOINCREMENT,
                    "Type" INTEGER NOT NULL,
                    "OldId" INTEGER NOT NULL,
                    "TransactionId" TEXT NOT NULL,
                    "AccountId" TEXT NULL,
                    "PostedDate" TEXT NULL,
                    "LocationId" TEXT NULL,
                    "Amount" TEXT NOT NULL);

                INSERT INTO "__Destinations" ("Type", "OldId", "TransactionId", "AccountId", "PostedDate", "LocationId", "Amount")
                SELECT 0, "Id", "SpendingTransactionId", "CreditAccountId", "CreditPostedDate", "LocationId", "Amount"
                FROM "SpendingTransactionDestinations" ORDER BY "Id";

                INSERT INTO "__Destinations" ("Type", "OldId", "TransactionId", "AccountId", "PostedDate", "LocationId", "Amount")
                SELECT 1, "Id", "IncomeTransactionId", "AccountId", "PostedDate", NULL, "Amount"
                FROM "IncomeTransactionIncomeDestinations" ORDER BY "Id";

                INSERT INTO "__Destinations" ("Type", "OldId", "TransactionId", "AccountId", "PostedDate", "LocationId", "Amount")
                SELECT 2, "Id", "AccountTransactionId", "CreditAccountId", "CreditPostedDate", "LocationId", "Amount"
                FROM "AccountTransactionDestinations" ORDER BY "Id";

                -- A refund's funds move from its source to its destination
                INSERT INTO "__Destinations" ("Type", "OldId", "TransactionId", "AccountId", "PostedDate", "LocationId", "Amount")
                SELECT 4, source."Id", txn."Id", txn."RefundTransaction_DestinationAccountId", txn."RefundTransaction_DestinationPostedDate", NULL, txn."Amount"
                FROM "RefundTransactionSources" AS source
                INNER JOIN "Transactions" AS txn ON txn."Id" = source."RefundTransactionId" ORDER BY source."Id";

                INSERT INTO "TransactionDestinations" ("Id", "AccountId", "PostedDate", "LocationId", "Amount", "TransactionId")
                SELECT "NewId", "AccountId", "PostedDate", "LocationId", "Amount", "TransactionId" FROM "__Destinations";

                INSERT INTO "TransactionDestinationFundAssignments" ("FundId", "Amount", "DestinationId")
                SELECT assignment."FundId", assignment."Amount", destination."NewId"
                FROM "SpendingTransactionDestinationFundAssignments" AS assignment
                INNER JOIN "__Destinations" AS destination ON destination."Type" = 0 AND destination."OldId" = assignment."DestinationId"
                ORDER BY assignment."Id";

                INSERT INTO "TransactionDestinationFundAssignments" ("FundId", "Amount", "DestinationId")
                SELECT assignment."FundId", assignment."Amount", destination."NewId"
                FROM "IncomeTransactionIncomeDestinationFundAssignments" AS assignment
                INNER JOIN "__Destinations" AS destination ON destination."Type" = 1 AND destination."OldId" = assignment."IncomeDestinationId"
                ORDER BY assignment."Id";

                INSERT INTO "TransactionDestinationFundAssignments" ("FundId", "Amount", "DestinationId")
                SELECT assignment."FundId", assignment."Amount", destination."NewId"
                FROM "RefundTransactionSourceFundAssignments" AS assignment
                INNER JOIN "__Destinations" AS destination ON destination."Type" = 4 AND destination."OldId" = assignment."SourceId"
                ORDER BY assignment."Id";

                INSERT INTO "TransactionIncomeLines" ("Description", "Amount", "TransactionId")
                SELECT "Description", "Amount", "IncomeTransactionId" FROM "IncomeTransactionIncomeLines" ORDER BY "Id";

                INSERT INTO "TransactionIncomeDeductions" ("Description", "Amount", "TransactionId")
                SELECT "Description", "Amount", "IncomeTransactionId" FROM "IncomeTransactionIncomeDeductions" ORDER BY "Id";

                -- Income lines used to be required, so many only repeat the whole amount. What they say is kept as the note instead
                CREATE TEMP TABLE "__RedundantIncomeLines" AS
                SELECT line."Id", line."TransactionId", TRIM(line."Description") AS "Description"
                FROM "TransactionIncomeLines" AS line
                INNER JOIN "Transactions" AS txn ON txn."Id" = line."TransactionId"
                WHERE ABS(line."Amount" - txn."Amount") <= 0.001
                    AND (SELECT COUNT(*) FROM "TransactionIncomeLines" WHERE "TransactionId" = txn."Id") = 1
                    AND NOT EXISTS (SELECT 1 FROM "TransactionIncomeDeductions" WHERE "TransactionId" = txn."Id");

                UPDATE "Transactions" AS txn
                SET "Note" = (SELECT line."Description" FROM "__RedundantIncomeLines" AS line WHERE line."TransactionId" = txn."Id")
                WHERE TRIM(COALESCE(txn."Note", '')) = ''
                    AND EXISTS (SELECT 1 FROM "__RedundantIncomeLines" AS line WHERE line."TransactionId" = txn."Id" AND line."Description" <> '');

                DELETE FROM "TransactionIncomeLines" WHERE "Id" IN (SELECT "Id" FROM "__RedundantIncomeLines");

                DROP TABLE "__RedundantIncomeLines";

                -- Spending already has its source in the renamed account columns, and income in the renamed location column
                UPDATE "Transactions"
                SET "SourceAccountId" = "IncomeTransaction_SourceAccountId",
                    "SourcePostedDate" = "IncomeTransaction_SourcePostedDate"
                WHERE "Type" = 1;

                UPDATE "Transactions"
                SET "SourceAccountId" = "AccountTransaction_DebitAccountId",
                    "SourcePostedDate" = "AccountTransaction_DebitPostedDate",
                    "SourceLocationId" = "AccountTransaction_SourceLocationId"
                WHERE "Type" = 2;

                UPDATE "Transactions" AS txn
                SET "SourceLocationId" = source."LocationId",
                    "SourceAccountId" = source."AccountId",
                    "SourcePostedDate" = source."PostedDate"
                FROM "RefundTransactionSources" AS source
                WHERE source."RefundTransactionId" = txn."Id";

                UPDATE "Transactions"
                SET "Kind" = CASE "Type" WHEN 3 THEN 'Fund' WHEN 5 THEN 'BalanceAdjustment' ELSE 'Account' END;

                -- Types are now worked out from both sides, so each one must come out the same as the type it was entered as
                INSERT INTO "__UnexpectedTransactionData"
                SELECT 'Transaction type does not match its accounts and locations: ' || merged."Id"
                FROM (
                    SELECT txn."Id",
                        txn."Type",
                        txn."SourceAccountId" IS NOT NULL AS "HasSourceAccount",
                        txn."SourceLocationId" IS NOT NULL AS "HasSourceLocation",
                        COALESCE(source."Type" IN ('Standard', 'CreditCard'), 0) AS "IsSourceTracked",
                        COUNT(destination."Id") AS "Destinations",
                        COALESCE(SUM(account."Type" IN ('Standard', 'CreditCard')), 0) AS "TrackedDestinations",
                        COUNT(destination."LocationId") AS "LocationDestinations"
                    FROM "Transactions" AS txn
                    LEFT JOIN "Accounts" AS source ON source."Id" = txn."SourceAccountId"
                    LEFT JOIN "TransactionDestinations" AS destination ON destination."TransactionId" = txn."Id"
                    LEFT JOIN "Accounts" AS account ON account."Id" = destination."AccountId"
                    WHERE txn."Kind" = 'Account'
                    GROUP BY txn."Id") AS merged
                WHERE merged."HasSourceAccount" = merged."HasSourceLocation"
                    OR merged."Destinations" = 0
                    OR (merged."HasSourceLocation" AND merged."LocationDestinations" > 0)
                    OR NOT CASE merged."Type"
                        WHEN 0 THEN merged."IsSourceTracked" AND merged."TrackedDestinations" = 0
                        WHEN 1 THEN NOT merged."IsSourceTracked" AND merged."TrackedDestinations" > 0 AND merged."LocationDestinations" = 0
                        WHEN 2 THEN merged."TrackedDestinations" = CASE WHEN merged."IsSourceTracked" THEN merged."Destinations" ELSE 0 END
                        WHEN 4 THEN NOT merged."IsSourceTracked" AND merged."TrackedDestinations" = merged."Destinations"
                        ELSE 0
                    END;

                INSERT INTO "__UnexpectedTransactionData"
                SELECT 'Destination has both or neither of an account and a location: ' || "TransactionId"
                FROM "TransactionDestinations"
                WHERE ("AccountId" IS NULL) = ("LocationId" IS NULL);

                INSERT INTO "__UnexpectedTransactionData"
                SELECT 'Destination amounts do not add up to the transaction amount: ' || txn."Id"
                FROM "Transactions" AS txn
                WHERE txn."Kind" = 'Account'
                    AND ABS(txn."Amount" - (SELECT SUM("Amount") FROM "TransactionDestinations" WHERE "TransactionId" = txn."Id")) > 0.001;

                INSERT INTO "__UnexpectedTransactionData"
                SELECT 'Some fund assignments were not copied'
                WHERE (SELECT COUNT(*) FROM "TransactionDestinationFundAssignments") <>
                    (SELECT COUNT(*) FROM "SpendingTransactionDestinationFundAssignments")
                    + (SELECT COUNT(*) FROM "IncomeTransactionIncomeDestinationFundAssignments")
                    + (SELECT COUNT(*) FROM "RefundTransactionSourceFundAssignments");

                -- SQLite can only raise fixed messages, but it repeats an invalid JSON path in its error
                INSERT INTO "__UnexpectedTransactionData"
                SELECT json_extract('{}', 'account_transaction_migration_found_unexpected_transaction_data: ' || GROUP_CONCAT("Problem", '; '))
                FROM "__UnexpectedTransactionData"
                HAVING COUNT(*) > 0;

                DROP TABLE "__Destinations";
                DROP TABLE "__UnexpectedTransactionData";
                """);

            migrationBuilder.DropForeignKey(
                name: "FK_Transactions_Accounts_AccountTransaction_DebitAccountId",
                table: "Transactions");

            migrationBuilder.DropForeignKey(
                name: "FK_Transactions_Accounts_IncomeTransaction_SourceAccountId",
                table: "Transactions");

            migrationBuilder.DropForeignKey(
                name: "FK_Transactions_Accounts_RefundTransaction_DestinationAccountId",
                table: "Transactions");

            migrationBuilder.DropForeignKey(
                name: "FK_Transactions_Accounts_SpendingTransaction_DebitAccountId",
                table: "Transactions");

            migrationBuilder.DropForeignKey(
                name: "FK_Transactions_Locations_AccountTransaction_SourceLocationId",
                table: "Transactions");

            migrationBuilder.DropForeignKey(
                name: "FK_Transactions_Locations_IncomeTransaction_SourceLocationId",
                table: "Transactions");

            migrationBuilder.DropTable(
                name: "AccountTransactionDestinations");

            migrationBuilder.DropTable(
                name: "IncomeTransactionIncomeDeductions");

            migrationBuilder.DropTable(
                name: "IncomeTransactionIncomeDestinationFundAssignments");

            migrationBuilder.DropTable(
                name: "IncomeTransactionIncomeLines");

            migrationBuilder.DropTable(
                name: "RefundTransactionSourceFundAssignments");

            migrationBuilder.DropTable(
                name: "SpendingTransactionDestinationFundAssignments");

            migrationBuilder.DropTable(
                name: "IncomeTransactionIncomeDestinations");

            migrationBuilder.DropTable(
                name: "RefundTransactionSources");

            migrationBuilder.DropTable(
                name: "SpendingTransactionDestinations");

            migrationBuilder.DropIndex(
                name: "IX_Transactions_AccountTransaction_DebitAccountId",
                table: "Transactions");

            migrationBuilder.DropIndex(
                name: "IX_Transactions_AccountTransaction_SourceLocationId",
                table: "Transactions");

            migrationBuilder.DropIndex(
                name: "IX_Transactions_IncomeTransaction_SourceAccountId",
                table: "Transactions");

            migrationBuilder.DropIndex(
                name: "IX_Transactions_RefundTransaction_DestinationAccountId",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "AccountTransaction_DebitAccountId",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "AccountTransaction_DebitPostedDate",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "AccountTransaction_SourceLocationId",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "IncomeTransaction_SourceAccountId",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "IncomeTransaction_SourcePostedDate",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "RefundTransaction_DestinationAccountId",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "RefundTransaction_DestinationPostedDate",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "TrackedAmount",
                table: "Transactions");

            migrationBuilder.AddForeignKey(
                name: "FK_Transactions_Accounts_SourceAccountId",
                table: "Transactions",
                column: "SourceAccountId",
                principalTable: "Accounts",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_Transactions_Locations_SourceLocationId",
                table: "Transactions",
                column: "SourceLocationId",
                principalTable: "Locations",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        /// <remarks>
        /// The old types can't hold everything an Account Transaction can, so going back means restoring a backup.
        /// </remarks>
        protected override void Down(MigrationBuilder migrationBuilder) =>
            throw new NotSupportedException("Merged account transactions cannot be split back into the old transaction types. Restore a backup instead.");
    }
}
