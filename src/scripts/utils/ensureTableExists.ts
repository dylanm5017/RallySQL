// src/utils/ensureTableExists.ts

import logger from "../logger";
import sql from "mssql";
import { ColumnDef } from "../../schema/COLUMN_TYPE";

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
  // Clone input columns and ensure an 'id' column exists
  const cols = [...columns];
  if (!cols.some((c) => c.name.toLowerCase() === "id")) {
    cols.unshift({
      name: "id",
      type: sql.BigInt,
      sqlType: "BIGINT IDENTITY(1,1)",
      options: { nullable: false },
      getValue: () => null,
    } as ColumnDef<T>);
    logger.debug(
      `generateCreateTableSQL: Added 'id' column to ${schema}.${table}`
    );
  }

  const columnDefs = cols
    .map((col) => {
      const typeDecl = col.sqlType ?? col.type.name;
      const nullable = col.options?.nullable ? "" : " NOT NULL";
      return `  [${col.name}] ${typeDecl}${nullable}`;
    })
    .join(",\n");

  const createSql = `
CREATE TABLE [${schema}].[${table}] (
${columnDefs},
  CONSTRAINT [PK_${table}] PRIMARY KEY CLUSTERED ([id])
);
`.trim();

  logger.debug(
    `generateCreateTableSQL: Generated CREATE TABLE SQL for ${schema}.${table}`
  );
  return createSql;
}

/**
 * Ensure a table exists in the database; if not, create it.
 *
 * In addition to checking/creating [schema].[table], this function also
 * checks/creates a staging table named [schema].[<table>_Staging], using the
 * same ColumnDef<T>[] definitions.
 */
export async function ensureTableExists<T>(
  pool: sql.ConnectionPool,
  schema: string,
  table: string,
  columns: ColumnDef<T>[]
): Promise<void> {
  logger.info(`Ensuring table [${schema}].[${table}] exists`);

  // 1) Check/create the main table [schema].[table]
  try {
    logger.debug(`Querying INFORMATION_SCHEMA for [${schema}].[${table}]`);
    const mainCheck = await pool
      .request()
      .input("schema", sql.NVarChar, schema)
      .input("table", sql.NVarChar, table).query(`
        SELECT 1
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = @schema
          AND TABLE_NAME   = @table;
      `);

    if (mainCheck.recordset.length === 0) {
      logger.info(`[${schema}].[${table}] not found. Creating table.`);
      const createMainSql = generateCreateTableSQL(schema, table, columns);
      await pool.request().query(createMainSql);
      logger.info(`Created [${schema}].[${table}]`);
    } else {
      logger.debug(`[${schema}].[${table}] already exists. Skipping creation.`);
    }
  } catch (err) {
    logger.error(`Error checking/creating main table [${schema}].[${table}]:`, {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // 2) Check/create the staging table [schema].[table_Staging]
  // Don't do this for the SyncMetaData table, as it has no staging
  if (table === "SyncMetaData") {
    logger.debug(
      `Skipping staging table for [${schema}].[${table}] (SyncMetaData)`
    );
    return;
  }

  const stagingTable = `${table}_Staging`;
  try {
    logger.info(`Ensuring staging table [${schema}].[${stagingTable}] exists`);
    const stagingCheck = await pool
      .request()
      .input("schema", sql.NVarChar, schema)
      .input("staging", sql.NVarChar, stagingTable).query(`
        SELECT 1
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = @schema
          AND TABLE_NAME   = @staging;
      `);

    if (stagingCheck.recordset.length === 0) {
      logger.info(
        `[${schema}].[${stagingTable}] not found. Creating staging table.`
      );
      const createStagingSql = generateCreateTableSQL(
        schema,
        stagingTable,
        columns
      );
      await pool.request().query(createStagingSql);
      logger.info(`Created [${schema}].[${stagingTable}]`);
    } else {
      logger.debug(
        `[${schema}].[${stagingTable}] already exists. Skipping creation.`
      );
    }
  } catch (err) {
    logger.error(
      `Error checking/creating staging table [${schema}].[${stagingTable}]:`,
      {
        error: err instanceof Error ? err.stack : err,
      }
    );
    throw err;
  }
}
