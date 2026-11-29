using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TRPGHelper.Infrastructure.Data.Migrations
{
    /// <summary>
    /// 角色卡不再有「草稿 / 待用 / 使用中 / 留存 / 归档」状态，改成只有一个角色等级。
    /// 老数据的 Status 直接丢掉（0-4 没有等级含义），新列 Level 统一从 1 级开始。
    /// </summary>
    public partial class RemoveCardStatusAddLevel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CharacterCards_OwnerId_Status",
                table: "CharacterCards");

            migrationBuilder.DropIndex(
                name: "IX_CharacterCards_RetainedAt",
                table: "CharacterCards");

            migrationBuilder.DropColumn(
                name: "RetainedAt",
                table: "CharacterCards");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "CharacterCards");

            migrationBuilder.AddColumn<int>(
                name: "Level",
                table: "CharacterCards",
                type: "INTEGER",
                nullable: false,
                defaultValue: 1);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Level",
                table: "CharacterCards");

            migrationBuilder.AddColumn<int>(
                name: "Status",
                table: "CharacterCards",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "RetainedAt",
                table: "CharacterCards",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_CharacterCards_OwnerId_Status",
                table: "CharacterCards",
                columns: new[] { "OwnerId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_CharacterCards_RetainedAt",
                table: "CharacterCards",
                column: "RetainedAt");
        }
    }
}
