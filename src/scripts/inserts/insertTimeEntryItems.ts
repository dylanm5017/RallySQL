import logger from "../logger";
import {
  fetchAllTimeEntryItems,
  TimeEntryItem,
} from "../../apis/timeEntryItems";
import { TIME_ENTRY_ITEM_COLUMNS } from "../../schema/TIME_ENTRY_ITEM_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../runners/insertScriptRunner";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { bulkUpsertInChunks } from "../utils/dbUtils";
import { fetchWithRetry } from "../../apis/fetchUtils";

export async function getTimeEntryItemsFromRally(): Promise<TimeEntryItem[]> {
  logger.info("Fetching TimeEntryItems from Rally…");
  try {
    const items = await fetchWithRetry(() => fetchAllTimeEntryItems());
    logger.info(`Fetched ${items.length} TimeEntryItems from Rally.`);
    return items;
  } catch (error) {
    logger.error("Error fetching TimeEntryItems from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

const CHUNK_SIZE = 1000;

export async function bulkInsertTimeEntryItems(
  items: TimeEntryItem[]
): Promise<void> {
  logger.info(
    `Starting bulk insert of ${items.length} TimeEntryItems into rally.TimeEntryItems`
  );

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.TimeEntryItems and staging table exist");
    await ensureTableExists(
      connection,
      "rally",
      "TimeEntryItems",
      TIME_ENTRY_ITEM_COLUMNS
    );
    logger.info("rally.TimeEntryItems is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for TimeEntryItems:", {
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
    getValues: (item) => TIME_ENTRY_ITEM_COLUMNS.map((col) => col.getValue(item, now)),
    items,
    chunkSize: CHUNK_SIZE,
  });
}

export async function getAndInsertTimeEntryItems(): Promise<void> {
  await runPipeline<TimeEntryItem>({
    fetchFn: getTimeEntryItemsFromRally,
    insertFn: bulkInsertTimeEntryItems,
    itemName: "TimeEntryItems",
  });
}
