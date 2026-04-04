import { fetchDeletedItems, type DeletedItem } from "../../../apis/deletedItems";
import logger from "../../../scripts/logger";
import { getLastSyncDate } from "../../../scripts/gets/getLastSyncDate";
import { SYNC_ARTIFACTS } from "../../../scripts/main";
import { runUpsertPipeline } from "../../../scripts/runners/upsertScriptRunner";
import { fetchTimeEntryItemsSinceLastSyncRaw } from "../fetch";
import { mapRallyTimeEntryItems } from "../map";
import { adaptTimeEntryItemsToMysqlRows } from "../mysql/adapter";
import {
  deleteTimeEntryItemsByRallyObjectIds,
  writeTimeEntryItems,
} from "../mysql/writer";
import type { MappedTimeEntryItem } from "../types";

export async function getTimeEntryItemsFromRally(): Promise<MappedTimeEntryItem[]> {
  logger.info("Fetching TimeEntryItems from Rally since last sync...");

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
    const rawItems = await fetchTimeEntryItemsSinceLastSyncRaw(lastSyncTime);
    const items = mapRallyTimeEntryItems(rawItems);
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
  items: MappedTimeEntryItem[]
): Promise<void> {
  const rows = adaptTimeEntryItemsToMysqlRows(items);
  await writeTimeEntryItems(rows);
}

export async function upsertDeletedTimeEntryItems(): Promise<void> {
  logger.info("Checking for deleted TimeEntryItems since last sync...");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.TimeEntryItem);

  if (!lastSyncTime) {
    logger.warn("No last sync time for TimeEntryItems; skipping deletion step.");
    return;
  }

  try {
    const deletedItems: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "TimeEntryItem"
    );

    logger.info(
      `Found ${deletedItems.length} deleted TimeEntryItems since last sync.`
    );

    const rallyObjectIds = deletedItems.map((item) => item.ItemOID);
    if (!rallyObjectIds.length) {
      logger.debug("No deleted TimeEntryItems to remove.");
      return;
    }

    logger.debug(`Deleted TimeEntryItem OIDs: ${rallyObjectIds.join(", ")}`);
    await deleteTimeEntryItemsByRallyObjectIds(rallyObjectIds);
  } catch (err) {
    logger.error("Error upserting deleted TimeEntryItems:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncTimeEntryItems(): Promise<void> {
  logger.info("Starting getAndSyncTimeEntryItems pipeline");
  await runUpsertPipeline<MappedTimeEntryItem>({
    fetchFn: getTimeEntryItemsFromRally,
    upsertFn: upsertTimeEntryItems,
    deleteFn: upsertDeletedTimeEntryItems,
    itemName: SYNC_ARTIFACTS.TimeEntryItem,
  });
  logger.info("Completed getAndSyncTimeEntryItems pipeline");
}
