import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { runUpsertPipeline } from "../runners/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import {
  fetchTimeEntryValuesSinceLastSync,
  TimeEntryValue,
} from "../../apis/timeEntryValues";
import { TIME_ENTRY_VALUE_COLUMNS } from "../../schema/TIME_ENTRY_VALUE_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { bulkUpsertInChunks } from "../utils/dbUtils";
import { fetchWithRetry } from "../../apis/fetchUtils";
import { ensureTimeEntrySummaryView } from "../create/createTimeEntrySummaryView";

const CHUNK_SIZE = 1000;

export async function getTimeEntryValuesFromRally(): Promise<TimeEntryValue[]> {
  logger.info("Fetching TimeEntryValues from Rally since last sync…");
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
    const values = await fetchWithRetry(() =>
      fetchTimeEntryValuesSinceLastSync(lastSyncTime)
    );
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
  values: TimeEntryValue[]
): Promise<void> {
  logger.info(
    `Starting upsert of ${values.length} TimeEntryValues into rally.TimeEntryValues`
  );

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.TimeEntryValues table exists");
    await ensureTableExists(
      connection,
      "rally",
      "TimeEntryValues",
      TIME_ENTRY_VALUE_COLUMNS
    );
    logger.info("rally.TimeEntryValues is ready");
  } catch (err) {
    logger.error("Error ensuring TimeEntryValues table exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!values.length) {
    logger.info("No TimeEntryValues to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<TimeEntryValue>({
    connection,
    table: "`rally`.`TimeEntryValues`",
    columns: TIME_ENTRY_VALUE_COLUMNS.map((col) => col.name),
    getValues: (value) =>
      TIME_ENTRY_VALUE_COLUMNS.map((col) => col.getValue(value, now)),
    items: values,
    chunkSize: CHUNK_SIZE,
  });
}

export async function upsertDeletedTimeEntryValues(): Promise<void> {
  logger.info("Checking for deleted TimeEntryValues since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.TimeEntryValue);
  if (!lastSyncTime) {
    logger.warn(
      "No last sync time for TimeEntryValues; skipping deletion step."
    );
    return;
  }

  try {
    const connection = await dbPool;
    const deletedValues: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "TimeEntryValue"
    );

    logger.info(
      `Found ${deletedValues.length} deleted TimeEntryValues since last sync.`
    );
    if (deletedValues.length === 0) {
      logger.debug("No deleted TimeEntryValues to remove.");
      return;
    }

    const oids = deletedValues.map((item) => item.ItemOID);
    logger.debug(`Deleted TimeEntryValue OIDs: ${oids.join(", ")}`);

    const placeholders = oids.map(() => "?").join(", ");
    const deleteSql = `
      DELETE FROM \`rally\`.\`TimeEntryValues\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

    await connection.query(deleteSql, oids);
    logger.info(
      `Deleted ${deletedValues.length} TimeEntryValues from rally.TimeEntryValues`
    );
  } catch (err) {
    logger.error("Error upserting deleted TimeEntryValues:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncTimeEntryValues(): Promise<void> {
  logger.info("Starting getAndSyncTimeEntryValues pipeline");
  await runUpsertPipeline<TimeEntryValue>({
    fetchFn: getTimeEntryValuesFromRally,
    upsertFn: upsertTimeEntryValues,
    deleteFn: upsertDeletedTimeEntryValues,
    itemName: SYNC_ARTIFACTS.TimeEntryValue,
  });
  const connection = await dbPool;
  await ensureTimeEntrySummaryView(connection);
  logger.info("Completed getAndSyncTimeEntryValues pipeline");
}

if (require.main === module) {
  getAndSyncTimeEntryValues().catch((err) => {
    logger.error("Sync TimeEntryValues encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
