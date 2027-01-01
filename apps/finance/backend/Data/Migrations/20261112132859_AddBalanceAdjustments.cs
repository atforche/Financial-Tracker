using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Data.Migrations
{
    /// <inheritdoc />
    /// <remarks>
    /// This also converted the one deployment's existing data, in a step that was removed once it had run. A database from
    /// before this migration keeps those transactions as transfers, with the same balances.
    /// </remarks>
    public partial class AddBalanceAdjustments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "BalanceAdjustment_AccountId",
                table: "Transactions",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Transactions_BalanceAdjustment_AccountId",
                table: "Transactions",
                column: "BalanceAdjustment_AccountId");

            migrationBuilder.AddForeignKey(
                name: "FK_Transactions_Accounts_BalanceAdjustment_AccountId",
                table: "Transactions",
                column: "BalanceAdjustment_AccountId",
                principalTable: "Accounts",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Transactions_Accounts_BalanceAdjustment_AccountId",
                table: "Transactions");

            migrationBuilder.DropIndex(
                name: "IX_Transactions_BalanceAdjustment_AccountId",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "BalanceAdjustment_AccountId",
                table: "Transactions");
        }
    }
}
