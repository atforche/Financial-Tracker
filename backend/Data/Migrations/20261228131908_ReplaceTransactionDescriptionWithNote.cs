using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Data.Migrations
{
    /// <inheritdoc />
    public partial class ReplaceTransactionDescriptionWithNote : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Every description is kept as a note. Plain SQL changes the column in place, where the equivalent
            // migration operations would rebuild the Transactions table that most other tables reference.
            migrationBuilder.Sql("""
                ALTER TABLE "Transactions" ADD COLUMN "Note" TEXT NULL;
                UPDATE "Transactions" SET "Note" = NULLIF(TRIM("Description"), '');
                ALTER TABLE "Transactions" DROP COLUMN "Description";
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE "Transactions" ADD COLUMN "Description" TEXT NOT NULL DEFAULT '';
                UPDATE "Transactions" SET "Description" = COALESCE("Note", '');
                ALTER TABLE "Transactions" DROP COLUMN "Note";
                """);
        }
    }
}
