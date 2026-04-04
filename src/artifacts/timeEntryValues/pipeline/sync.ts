import { fetchDeletedItems, type DeletedItem } from "../../../apis/deletedItems";
import { dbPool } from "../../../clients/dbClient";
import { ensureTimeEntrySummaryView } from "../../../scripts/create/createTimeEntrySummaryView";
import logger from "../../../scripts/logger";
import { getLastSyncDate } from "../../../scripts/gets/getLastSyncDate";
import { SYNC_ARTIFACTS } from "../../../scripts/main";
import { runUpsertPipeline } from "../../../scripts/runners/upsertScriptRunner";
import { fetchTimeEntryValuesSinceLastSyncRaw } from "../fetch";
import { mapRallyTimeEntryValues } from "../map";
import { adaptTimeEntryValuesToMysqlRows } from "../mysql/adapter";
import {
  deleteTimeEntryValuesByRallyObjectIds,
  writeTimeEntryValues,
} from "../mysql/writer";
import type { MappedTimeEntryValue } from "../types";

export async function getTimeEntryValuesFromRally(): Promise<MappedTimeEntryValue[]> {
  logger.info("Fetching TimeEntryValues from Rally since last sync...");

  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.TimeEntryValue);
    if (!lastSyncTime) {
      logger.warn(
        "No last sync date found for TimeEntryValues; returning empty list."
      );
      return [];
    }

    logger.debug(
      `Last sync date for TimeEntryValues: ${lastSyncTime.toISOString()}`
    );
    const rawValues = await fetchTimeEntryValuesSinceLastSyncRaw(lastSyncTime);
    const values = mapRallyTimeEntryValues(rawValues);
    logger.info(`Fetched ${values.length} TimeEntryValues from Rally.`);
    return values;
  } catch (error) {
    logger.error("Error fetching TimeEntryValues from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function upsertTimeEntryValues(
  values: MappedTimeEntryValue[]
): Promise<void> {
  const rows = adaptTimeEntryValuesToMysqlRows(values);
  await writeTimeEntryValues(rows);
}

export async function upsertDeletedTimeEntryValues(): Promise<void> {
  logger.info("Checking for deleted TimeEntryValues since last sync...");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.TimeEntryValue);

  if (!lastSyncTime) {
    logger.warn(
      "No last sync time for TimeEntryValues; skipping deletion step."
    );
    return;
  }

  try {
    const deletedValues: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "TimeEntryValue"
    );

    logger.info(
      `Found ${deletedValues.length} deleted TimeEntryValues since last sync.`
    );

    const rallyObjectIds = deletedValues.map((item) => item.ItemOID);
    if (!rallyObjectIds.length) {
      logger.debug("No deleted TimeEntryValues to remove.");
      return;
    }

    logger.debug(`Deleted TimeEntryValue OIDs: ${rallyObjectIds.join(", ")}`);
    await deleteTimeEntryValuesByRallyObjectIds(rallyObjectIds);
  } catch (err) {
    logger.error("Error upserting deleted TimeEntryValues:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncTimeEntryValues(): Promise<void> {
  logger.info("Starting getAndSyncTimeEntryValues pipeline");
  await runUpsertPipeline<MappedTimeEntryValue>({
    fetchFn: getTimeEntryValuesFromRally,
    upsertFn: upsertTimeEntryValues,
    deleteFn: upsertDeletedTimeEntryValues,
    itemName: SYNC_ARTIFACTS.TimeEntryValue,
  });
  const connection = await dbPool;
  await ensureTimeEntrySummaryView(connection);
  logger.info("Completed getAndSyncTimeEntryValues pipeline");
}
