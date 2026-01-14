import logger from "../logger";
import {
  fetchAllTimeEntryValues,
  TimeEntryValue,
} from "../../apis/timeEntryValues";
import { TIME_ENTRY_VALUE_COLUMNS } from "../../schema/TIME_ENTRY_VALUE_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../runners/insertScriptRunner";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { bulkUpsertInChunks } from "../utils/dbUtils";
import { fetchWithRetry } from "../../apis/fetchUtils";

export async function getTimeEntryValuesFromRally(): Promise<TimeEntryValue[]> {
  logger.info("Fetching TimeEntryValues from Rally…");
  try {
    const values = await fetchWithRetry(() => fetchAllTimeEntryValues());
    logger.info(`Fetched ${values.length} TimeEntryValues from Rally.`);
    return values;
  } catch (error) {
    logger.error("Error fetching TimeEntryValues from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

const CHUNK_SIZE = 1000;

export async function bulkInsertTimeEntryValues(
  values: TimeEntryValue[]
): Promise<void> {
  logger.info(
    `Starting bulk insert of ${values.length} TimeEntryValues into rally.TimeEntryValues`
  );

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.TimeEntryValues and staging table exist");
    await ensureTableExists(
      connection,
      "rally",
      "TimeEntryValues",
      TIME_ENTRY_VALUE_COLUMNS
    );
    logger.info("rally.TimeEntryValues is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for TimeEntryValues:", {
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

export async function getAndInsertTimeEntryValues(): Promise<void> {
  await runPipeline<TimeEntryValue>({
    fetchFn: getTimeEntryValuesFromRally,
    insertFn: bulkInsertTimeEntryValues,
    itemName: "TimeEntryValues",
  });
}
