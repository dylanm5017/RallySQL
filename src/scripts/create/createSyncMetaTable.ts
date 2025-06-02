import logger from "../logger";
import {
  SYNC_META_DATA_COLUMNS,
  SyncMetaData,
} from "../../schema/SYNC_META_DATA";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../utils/ensureTableExists";

export async function createSyncMetaTable(artifacts: string[]): Promise<void> {
  const connection = await dbPool;
  logger.info("Starting creation/check of SyncMetaData table");

  // Ensure the SyncMetaData table exists
  try {
    logger.debug("Ensuring `rally`.`SyncMetaData` table exists");
    await ensureTableExists(
      connection,
      "rally",
      "SyncMetaData",
      SYNC_META_DATA_COLUMNS
    );
    logger.info("`rally`.`SyncMetaData` is ready");
  } catch (err) {
    logger.error("Error ensuring SyncMetaData table exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // Check if the table already has rows
  let count: number;
  try {
    logger.debug("Querying count from `rally`.`SyncMetaData`");
    const [rows] = await connection.query(
      "SELECT COUNT(*) AS count FROM `rally`.`SyncMetaData`"
    );
    count = (rows as any)[0].count;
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

  // Build parameterized bulk insert for initial rows
  const now = new Date();
  const columns = SYNC_META_DATA_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const rowsToInsert: any[][] = [];

  for (const entityType of artifacts) {
    const meta: SyncMetaData = {
      EntityType: entityType,
      lastSyncDate: now,
      updatedAt: now,
    };
    const values = SYNC_META_DATA_COLUMNS.map((col) => col.getValue(meta, now));
    rowsToInsert.push(values);
  }

  if (rowsToInsert.length > 0) {
    try {
      const sql = `
        INSERT INTO \`rally\`.\`SyncMetaData\` (${columns.join(", ")})
        VALUES ${rowsToInsert.map(() => placeholders).join(", ")}
      `;
      const flatValues = rowsToInsert.flat();
      await connection.query(sql, flatValues);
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
}
