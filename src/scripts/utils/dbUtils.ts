// src/scripts/utils/chunkArray.ts

import type { Connection } from "mysql2/promise";
import logger from "../logger";

/**
 * Splits an array into chunks of the given size.
 */
export function chunkArray<T>(arr: T[], chunkSize: number): T[][] {
  if (chunkSize <= 0) throw new Error("chunkSize must be > 0");
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += chunkSize) {
    result.push(arr.slice(i, i + chunkSize));
  }
  return result;
}

/**
 * Generic chunked bulk upsert using ON DUPLICATE KEY UPDATE.
 */
export async function bulkUpsertInChunks<T>({
  connection,
  table,
  columns,
  getValues,
  items,
  chunkSize = 1000,
}: {
  connection: Connection;
  table: string; // e.g., `rally.Workspaces`
  columns: string[];
  getValues: (item: T) => any[];
  items: T[];
  chunkSize?: number;
}) {
  if (!items.length) return;
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  let total = 0;

  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const rows = chunk.map(getValues);
    const sql = `
      INSERT INTO ${table} (${columns.join(", ")})
      VALUES ${rows.map(() => placeholders).join(",\n")}
      ON DUPLICATE KEY UPDATE
        ${columns.map((col) => `${col} = VALUES(${col})`).join(", ")}
    `;
    const flatValues = rows.flat();

    try {
      await connection.query(sql, flatValues);
      total += rows.length;
      logger.info(
        `Upserted chunk of ${rows.length} into ${table} (total: ${total})`
      );
    } catch (err) {
      logger.error(`bulkUpsertInChunks failed for ${table}:`, err);
      throw err;
    }
  }
  logger.info(`Finished upserting ${total} rows into ${table}`);
}
