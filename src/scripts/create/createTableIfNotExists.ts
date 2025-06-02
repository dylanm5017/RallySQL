// src/utils/ensureTableExists.ts

import logger from "../logger";
import { ColumnDef } from "../../schema/COLUMN_TYPE";
import type { Connection } from "mysql2/promise";

/**
 * Generate a CREATE TABLE statement for any ColumnDef<T>[].
 * Automatically adds an 'id' BIGINT AUTO_INCREMENT NOT NULL column and
 * sets it as the primary key.
 */
export function generateCreateTableSQL<T>(
  schema: string,
  table: string,
  columns: ColumnDef<T>[]
): string {
  // Clone columns, ensure 'id' column exists at front
  const cols = [...columns];
  const hasId = cols.some((c) => c.name.toLowerCase() === "id");
  if (!hasId) {
    cols.unshift({
      name: "id",
      type: "BIGINT",
      sqlType: "BIGINT AUTO_INCREMENT",
      options: { nullable: false },
      getValue: () => null,
    } as ColumnDef<T>);
    logger.debug(
      `generateCreateTableSQL: Added 'id' column to ${schema}.${table}`
    );
  }

  const hasRallyId = cols.some((c) => c.name === "rally_object_id");

  const columnDefs = cols
    .map((col) => {
      const typeDecl = col.sqlType ?? col.type;
      const nullable = col.options?.nullable ? "" : " NOT NULL";
      return `  \`${col.name}\` ${typeDecl}${nullable}`;
    })
    .join(",\n");

  // Build table identifier
  const tableIdentifier = schema
    ? `\`${schema}\`.\`${table}\``
    : `\`${table}\``;

  // Compose the CREATE statement
  const uniqueRallyObjectId = hasRallyId
    ? `, UNIQUE KEY \`uniq_rally_object_id\` (\`rally_object_id\`)`
    : "";

  const createSql = `
CREATE TABLE ${tableIdentifier} (
${columnDefs},
  PRIMARY KEY (\`id\`)
  ${uniqueRallyObjectId}
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`.trim();

  logger.debug(
    `generateCreateTableSQL: Generated CREATE TABLE SQL for ${schema}.${table}`
  );
  return createSql;
}

/**
 * Ensure a table exists in the database; if not, create it.
 *
 * In addition to checking/creating \`schema\`.\`table\`, this function also
 * checks/creates a staging table named \`schema\`.\`<table>_Staging\`, using the
 * same ColumnDef<T>[] definitions.
 */
export async function ensureTableExists<T>(
  connection: Connection,
  schema: string,
  table: string,
  columns: ColumnDef<T>[]
): Promise<void> {
  if (!connection) {
    throw new Error("Database connection is not established");
  }

  // Check if schema exists
  logger.debug(`Checking if schema \`${schema}\` exists`);
  const [schemaCheck]: any = await connection.query(
    `
      SELECT 1
      FROM INFORMATION_SCHEMA.SCHEMATA
      WHERE SCHEMA_NAME = ?
      LIMIT 1;
    `,
    [schema]
  );

  if (schemaCheck.length === 0) {
    logger.info(`Schema \`${schema}\` does not exist. Creating schema.`);
    await connection.query("CREATE DATABASE IF NOT EXISTS rally;");
    logger.info(`Created schema \`${schema}\``);
  } else {
    logger.debug(`Schema \`${schema}\` already exists. Skipping creation.`);
  }

  logger.info(`Ensuring table \`${schema}\`.\`${table}\` exists`);

  // 1) Check/create the main table
  try {
    logger.debug(`Querying INFORMATION_SCHEMA for \`${schema}\`.\`${table}\``);
    const [mainCheck]: any = await connection.query(
      `
        SELECT 1
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = ?
          AND TABLE_NAME   = ?
        LIMIT 1;
      `,
      [schema, table]
    );

    if (mainCheck.length === 0) {
      logger.info(`\`${schema}\`.\`${table}\` not found. Creating table.`);
      const createMainSql = generateCreateTableSQL(schema, table, columns);
      await connection.query(createMainSql);
      logger.info(`Created \`${schema}\`.\`${table}\``);
    } else {
      logger.debug(
        `\`${schema}\`.\`${table}\` already exists. Skipping creation.`
      );
    }
  } catch (err) {
    logger.error(
      `Error checking/creating main table \`${schema}\`.\`${table}\`:`,
      {
        error: err instanceof Error ? err.stack : err,
      }
    );
    throw err;
  }

  // 2) Check/create the staging table
  if (table === "SyncMetaData") {
    logger.debug(
      `Skipping staging table for \`${schema}\`.\`${table}\` (SyncMetaData)`
    );
    return;
  }

  const stagingTable = `${table}_Staging`;
  try {
    logger.info(
      `Ensuring staging table \`${schema}\`.\`${stagingTable}\` exists`
    );
    const [stagingCheck]: any = await connection.query(
      `
        SELECT 1
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = ?
          AND TABLE_NAME   = ?
        LIMIT 1;
      `,
      [schema, stagingTable]
    );

    if (stagingCheck.length === 0) {
      logger.info(
        `\`${schema}\`.\`${stagingTable}\` not found. Creating staging table.`
      );
      const createStagingSql = generateCreateTableSQL(
        schema,
        stagingTable,
        columns
      );
      await connection.query(createStagingSql);
      logger.info(`Created \`${schema}\`.\`${stagingTable}\``);
    } else {
      logger.debug(
        `\`${schema}\`.\`${stagingTable}\` already exists. Skipping creation.`
      );
    }
  } catch (err) {
    logger.error(
      `Error checking/creating staging table \`${schema}\`.\`${stagingTable}\`:`,
      {
        error: err instanceof Error ? err.stack : err,
      }
    );
    throw err;
  }
}
