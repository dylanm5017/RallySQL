import {
  SYNC_META_DATA_COLUMNS,
  SyncMetaData,
} from "../../schema/SYNC_META_DATA";

import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";

export async function createSyncMetaTable(artifacts: string[]): Promise<void> {
  const pool = await dbPool;

  // Ensure the SyncMetaData table exists
  await ensureTableExists(
    pool,
    "rally",
    "SyncMetaData",
    SYNC_META_DATA_COLUMNS
  );

  // Check if the table already has rows
  const result = await pool
    .request()
    .query("SELECT COUNT(*) AS count FROM [rally].[SyncMetaData]");
  const count = result.recordset[0].count;
  if (count > 0) {
    console.log(
      "SyncMetaData table already exists and is not empty. Skipping creation."
    );
    return;
  }

  // Prepare a TVP for bulk insert into [rally].[SyncMetaData]
  const tvp = new sql.Table("rally.SyncMetaData");
  for (const col of SYNC_META_DATA_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options || {});
  }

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

  // Bulk-insert the initial rows
  try {
    await pool.request().bulk(tvp);
    console.log(
      "Inserted initial SyncMetaData records for:",
      artifacts.join(", ")
    );
  } catch (err) {
    console.error("Error inserting initial SyncMetaData records:", err);
    throw err;
  }
}
