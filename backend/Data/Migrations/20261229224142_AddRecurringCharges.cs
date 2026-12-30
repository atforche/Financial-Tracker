using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Data.Migrations
{
    /// <inheritdoc />
    public partial class AddRecurringCharges : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "RecurringChargeDate",
                table: "Transactions",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "RecurringChargeId",
                table: "Transactions",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IgnoresRecurringChargeSuggestions",
                table: "Locations",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "IgnoresRecurringChargeSuggestions",
                table: "Accounts",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateTable(
                name: "RecurringCharges",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    AccountId = table.Column<Guid>(type: "TEXT", nullable: false),
                    StartDate = table.Column<DateOnly>(type: "TEXT", nullable: false),
                    EndDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Interval_Count = table.Column<int>(type: "INTEGER", nullable: false),
                    Interval_Unit = table.Column<int>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RecurringCharges", x => x.Id);
                    table.ForeignKey(
                        name: "FK_RecurringCharges_Accounts_AccountId",
                        column: x => x.AccountId,
                        principalTable: "Accounts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "RecurringChargeDestinations",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    AccountId = table.Column<Guid>(type: "TEXT", nullable: true),
                    LocationId = table.Column<Guid>(type: "TEXT", nullable: true),
                    FundId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Amount = table.Column<decimal>(type: "TEXT", nullable: true),
                    RecurringChargeId = table.Column<Guid>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RecurringChargeDestinations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_RecurringChargeDestinations_Accounts_AccountId",
                        column: x => x.AccountId,
                        principalTable: "Accounts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_RecurringChargeDestinations_Funds_FundId",
                        column: x => x.FundId,
                        principalTable: "Funds",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_RecurringChargeDestinations_Locations_LocationId",
                        column: x => x.LocationId,
                        principalTable: "Locations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_RecurringChargeDestinations_RecurringCharges_RecurringChargeId",
                        column: x => x.RecurringChargeId,
                        principalTable: "RecurringCharges",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "RecurringChargeSkips",
                columns: table => new
                {
                    Date = table.Column<DateOnly>(type: "TEXT", nullable: false),
                    RecurringChargeId = table.Column<Guid>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RecurringChargeSkips", x => new { x.RecurringChargeId, x.Date });
                    table.ForeignKey(
                        name: "FK_RecurringChargeSkips_RecurringCharges_RecurringChargeId",
                        column: x => x.RecurringChargeId,
                        principalTable: "RecurringCharges",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Transactions_RecurringChargeId_RecurringChargeDate",
                table: "Transactions",
                columns: new[] { "RecurringChargeId", "RecurringChargeDate" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_RecurringChargeDestinations_AccountId",
                table: "RecurringChargeDestinations",
                column: "AccountId");

            migrationBuilder.CreateIndex(
                name: "IX_RecurringChargeDestinations_FundId",
                table: "RecurringChargeDestinations",
                column: "FundId");

            migrationBuilder.CreateIndex(
                name: "IX_RecurringChargeDestinations_LocationId",
                table: "RecurringChargeDestinations",
                column: "LocationId");

            migrationBuilder.CreateIndex(
                name: "IX_RecurringChargeDestinations_RecurringChargeId",
                table: "RecurringChargeDestinations",
                column: "RecurringChargeId");

            migrationBuilder.CreateIndex(
                name: "IX_RecurringCharges_AccountId",
                table: "RecurringCharges",
                column: "AccountId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "RecurringChargeDestinations");

            migrationBuilder.DropTable(
                name: "RecurringChargeSkips");

            migrationBuilder.DropTable(
                name: "RecurringCharges");

            migrationBuilder.DropIndex(
                name: "IX_Transactions_RecurringChargeId_RecurringChargeDate",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "RecurringChargeDate",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "RecurringChargeId",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "IgnoresRecurringChargeSuggestions",
                table: "Locations");

            migrationBuilder.DropColumn(
                name: "IgnoresRecurringChargeSuggestions",
                table: "Accounts");
        }
    }
}
