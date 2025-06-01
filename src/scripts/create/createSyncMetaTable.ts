// src/scripts/create/createSyncMetaTable.ts

import logger from "../logger";
import {
  SYNC_META_DATA_COLUMNS,
  SyncMetaData,
} from "../../schema/SYNC_META_DATA";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";

export async function createSyncMetaTable(artifacts: string[]): Promise<void> {
  const pool = await dbPool;
  logger.info("Starting creation/check of SyncMetaData table");

  // Ensure the SyncMetaData table exists
  try {
    logger.debug("Ensuring [rally].[SyncMetaData] table exists");
    await ensureTableExists(
      pool,
      "rally",
      "SyncMetaData",
      SYNC_META_DATA_COLUMNS
    );
    logger.info("[rally].[SyncMetaData] is ready");
  } catch (err) {
    logger.error("Error ensuring SyncMetaData table exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // Check if the table already has rows
  let count: number;
  try {
    logger.debug("Querying count from [rally].[SyncMetaData]");
    const result = await pool
      .request()
      .query("SELECT COUNT(*) AS count FROM [rally].[SyncMetaData]");
    count = result.recordset[0].count;
    logger.info(`SyncMetaData row count: ${count}`);
  } catch (err) {
    logger.error("Error querying SyncMetaData row count:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (count > 0) {
    logger.info(
      "SyncMetaData table already exists and is not empty. Skipping initial insert."
    );
    return;
  }

  logger.info("Preparing initial SyncMetaData records for artifacts:", {
    artifacts,
  });

  // Prepare a TVP for bulk insert into [rally].[SyncMetaData]
  const tvp = new sql.Table("rally.SyncMetaData");
  for (const col of SYNC_META_DATA_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options || {});
  }
  logger.debug(
    `Built TVP columns: ${SYNC_META_DATA_COLUMNS.map((c) => c.name).join(", ")}`
  );

  const now = new Date();
  for (const entityType of artifacts) {
    const meta: SyncMetaData = {
      EntityType: entityType,
      lastSyncDate: now,
      updatedAt: now,
    };
    const values = SYNC_META_DATA_COLUMNS.map((col) => col.getValue(meta, now));
    tvp.rows.add(...values);
  }
  logger.debug(`Populated TVP with ${tvp.rows.length} rows.`);

  // Bulk-insert the initial rows
  try {
    await pool.request().bulk(tvp);
    logger.info(
      "Inserted initial SyncMetaData records for:",
      artifacts.join(", ")
    );
  } catch (err) {
    logger.error("Error inserting initial SyncMetaData records:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}
