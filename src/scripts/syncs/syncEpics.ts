// src/scripts/syncs/syncEpics.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { runUpsertPipeline } from "../runners/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { Epic, fetchEpicsSinceLastSync } from "../../apis/epics";
import { EPIC_COLUMNS } from "../../schema/EPIC_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { bulkUpsertInChunks, chunkArray } from "../utils/dbUtils";
import { fetchWithRetry } from "../../apis/fetchUtils";

// Fetch epics from Rally since last sync
export async function getEpicsFromRally(): Promise<Epic[]> {
  logger.info("Fetching Epics from Rally since last sync…");
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Epic);
    if (!lastSyncTime) {
      logger.warn("No last sync date found for Epics; returning empty list.");
      return [];
    }
    logger.debug(`Last sync date for Epics: ${lastSyncTime.toISOString()}`);
    const epics = await fetchWithRetry(() =>
      fetchEpicsSinceLastSync(lastSyncTime)
    );
    logger.info(`Fetched ${epics.length} Epics from Rally.`);
    return epics;
  } catch (error) {
    logger.error("Error fetching Epics from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// CHUNK SIZE: Tweak as needed for your DB
const CHUNK_SIZE = 1000;

// Upsert epics into rally.Epics using chunked ON DUPLICATE KEY UPDATE
export async function upsertEpics(epics: Epic[]): Promise<void> {
  logger.info(`Starting upsert of ${epics.length} Epics into rally.Epics`);

  const connection = await dbPool;

  // Ensure the Epics table exists
  try {
    logger.debug("Ensuring rally.Epics and staging table exist");
    await ensureTableExists(connection, "rally", "Epics", EPIC_COLUMNS);
    logger.info("rally.Epics is ready");
  } catch (err) {
    logger.error("Error ensuring Epics table exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!epics.length) {
    logger.info("No Epics to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<Epic>({
    connection,
    table: "`rally`.`Epics`",
    columns: EPIC_COLUMNS.map((col) => col.name),
    getValues: (epic) => EPIC_COLUMNS.map((col) => col.getValue(epic, now)),
    items: epics,
    chunkSize: CHUNK_SIZE,
  });
}
  
// Delete epics that have been deleted in Rally
export async function upsertDeletedEpics(): Promise<void> {
  logger.info("Checking for deleted Epics since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Epic);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Epics; skipping deletion step.");
    return;
  }

  try {
    const connection = await dbPool;
    const deletedEpics: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Portfolio Item"
    );

    logger.info(`Found ${deletedEpics.length} deleted Epics since last sync.`);
    if (!deletedEpics.length) {
      logger.debug("No deleted Epics to remove.");
      return;
    }

    const oids = deletedEpics.map((item) => item.ItemOID);
    logger.debug(`Deleted Epic OIDs: ${oids.join(", ")}`);

    // Use parameterized query for deletion
    const placeholders = oids.map(() => "?").join(", ");
    const deleteSql = `
      DELETE FROM \`rally\`.\`Epics\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

    await connection.query(deleteSql, oids);
    logger.info(`Deleted ${deletedEpics.length} Epics from rally.Epics`);
  } catch (err) {
    logger.error("Error upserting deleted Epics:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncEpics(): Promise<void> {
  logger.info("Starting getAndSyncEpics pipeline");
  await runUpsertPipeline<Epic>({
    fetchFn: getEpicsFromRally,
    upsertFn: upsertEpics,
    deleteFn: upsertDeletedEpics,
    itemName: SYNC_ARTIFACTS.Epic,
  });
  logger.info("Completed getAndSyncEpics pipeline");
}

// Run if executed directly
if (require.main === module) {
  getAndSyncEpics().catch((err) => {
    logger.error("Sync epics encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
