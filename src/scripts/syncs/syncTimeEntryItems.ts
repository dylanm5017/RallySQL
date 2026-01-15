import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { runUpsertPipeline } from "../runners/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import {
  fetchTimeEntryItemsSinceLastSync,
  TimeEntryItem,
} from "../../apis/timeEntryItems";
import { TIME_ENTRY_ITEM_COLUMNS } from "../../schema/TIME_ENTRY_ITEM_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { bulkUpsertInChunks } from "../utils/dbUtils";
import { fetchWithRetry } from "../../apis/fetchUtils";

const CHUNK_SIZE = 1000;

export async function getTimeEntryItemsFromRally(): Promise<TimeEntryItem[]> {
  logger.info("Fetching TimeEntryItems from Rally since last sync…");
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.TimeEntryItem);
    if (!lastSyncTime) {
      logger.warn(
        "No last sync date found for TimeEntryItems; returning empty list."
      );
      return [];
    }
    logger.debug(
      `Last sync date for TimeEntryItems: ${lastSyncTime.toISOString()}`
    );
    const items = await fetchWithRetry(() =>
      fetchTimeEntryItemsSinceLastSync(lastSyncTime)
    );
    logger.info(`Fetched ${items.length} TimeEntryItems from Rally.`);
    return items;
  } catch (error) {
    logger.error("Error fetching TimeEntryItems from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function upsertTimeEntryItems(
  items: TimeEntryItem[]
): Promise<void> {
  logger.info(
    `Starting upsert of ${items.length} TimeEntryItems into rally.TimeEntryItems`
  );

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.TimeEntryItems table exists");
    await ensureTableExists(
      connection,
      "rally",
      "TimeEntryItems",
      TIME_ENTRY_ITEM_COLUMNS
    );
    logger.info("rally.TimeEntryItems is ready");
  } catch (err) {
    logger.error("Error ensuring TimeEntryItems table exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!items.length) {
    logger.info("No TimeEntryItems to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<TimeEntryItem>({
    connection,
    table: "`rally`.`TimeEntryItems`",
    columns: TIME_ENTRY_ITEM_COLUMNS.map((col) => col.name),
    getValues: (item) =>
      TIME_ENTRY_ITEM_COLUMNS.map((col) => col.getValue(item, now)),
    items,
    chunkSize: CHUNK_SIZE,
  });
}

export async function upsertDeletedTimeEntryItems(): Promise<void> {
  logger.info("Checking for deleted TimeEntryItems since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.TimeEntryItem);
  if (!lastSyncTime) {
    logger.warn(
      "No last sync time for TimeEntryItems; skipping deletion step."
    );
    return;
  }

  try {
    const connection = await dbPool;
    const deletedItems: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "TimeEntryItem"
    );

    logger.info(
      `Found ${deletedItems.length} deleted TimeEntryItems since last sync.`
    );
    if (deletedItems.length === 0) {
      logger.debug("No deleted TimeEntryItems to remove.");
      return;
    }

    const oids = deletedItems.map((item) => item.ItemOID);
    logger.debug(`Deleted TimeEntryItem OIDs: ${oids.join(", ")}`);

    const placeholders = oids.map(() => "?").join(", ");
    const deleteSql = `
      DELETE FROM \`rally\`.\`TimeEntryItems\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

    await connection.query(deleteSql, oids);
    logger.info(
      `Deleted ${deletedItems.length} TimeEntryItems from rally.TimeEntryItems`
    );
  } catch (err) {
    logger.error("Error upserting deleted TimeEntryItems:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncTimeEntryItems(): Promise<void> {
  logger.info("Starting getAndSyncTimeEntryItems pipeline");
  await runUpsertPipeline<TimeEntryItem>({
    fetchFn: getTimeEntryItemsFromRally,
    upsertFn: upsertTimeEntryItems,
    deleteFn: upsertDeletedTimeEntryItems,
    itemName: SYNC_ARTIFACTS.TimeEntryItem,
  });
  logger.info("Completed getAndSyncTimeEntryItems pipeline");
}

if (require.main === module) {
  getAndSyncTimeEntryItems().catch((err) => {
    logger.error("Sync TimeEntryItems encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
