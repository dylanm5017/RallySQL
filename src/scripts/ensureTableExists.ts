import sql from "mssql";
import { ColumnDef } from "../schema/COLUMN_TYPE";

/**
 * Generate a CREATE TABLE statement for any ColumnDef<T>[].
 * Automatically adds an 'id' BIGINT IDENTITY(1,1) NOT NULL column and
 * sets it as the primary key.
 */
export function generateCreateTableSQL<T>(
  schema: string,
  table: string,
  columns: ColumnDef<T>[]
): string {
  // clone input columns and ensure 'id' exists
  const cols = [...columns];
  if (!cols.some((c) => c.name.toLowerCase() === "id")) {
    cols.unshift({
      name: "id",
      type: sql.BigInt,
      sqlType: "BIGINT IDENTITY(1,1)",
      options: { nullable: false },
      getValue: () => null,
    } as ColumnDef<T>);
  }

  const columnDefs = cols
    .map((col) => {
      const typeDecl = col.sqlType ?? col.type.name;
      const nullable = col.options?.nullable ? "" : " NOT NULL";
      return `  [${col.name}] ${typeDecl}${nullable}`;
    })
    .join(",\n");

  return `
CREATE TABLE [${schema}].[${table}] (
${columnDefs},
  CONSTRAINT [PK_${table}] PRIMARY KEY CLUSTERED ([id])
);
`.trim();
}

/**
 * Ensure a table exists in the database; if not, create it.
 */
export async function ensureTableExists<T>(
  pool: sql.ConnectionPool,
  schema: string,
  table: string,
  columns: ColumnDef<T>[]
): Promise<void> {
  const result = await pool
    .request()
    .input("schema", sql.NVarChar, schema)
    .input("table", sql.NVarChar, table).query(`
      SELECT 1
      FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = @schema
        AND TABLE_NAME   = @table;
    `);

  if (result.recordset.length === 0) {
    const createSql = generateCreateTableSQL(schema, table, columns);
    await pool.request().query(createSql);
    console.log(`✅ Created [${schema}].[${table}]`);
  }
}
