import logger from "../../../scripts/logger";
import { runPipeline } from "../../../scripts/runners/insertScriptRunner";
import { fetchAllTimeEntryValuesRaw } from "../fetch";
import { mapRallyTimeEntryValues } from "../map";
import { adaptTimeEntryValuesToMysqlRows } from "../mysql/adapter";
import { writeTimeEntryValues } from "../mysql/writer";
import type { MappedTimeEntryValue } from "../types";

export async function getTimeEntryValuesFromRally(): Promise<MappedTimeEntryValue[]> {
  logger.info("Fetching TimeEntryValues from Rally...");

  try {
    const rawValues = await fetchAllTimeEntryValuesRaw();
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

export async function bulkInsertTimeEntryValues(
  values: MappedTimeEntryValue[]
): Promise<void> {
  const rows = adaptTimeEntryValuesToMysqlRows(values);
  await writeTimeEntryValues(rows);
}

export async function getAndInsertTimeEntryValues(): Promise<void> {
  await runPipeline<MappedTimeEntryValue>({
    fetchFn: getTimeEntryValuesFromRally,
    insertFn: bulkInsertTimeEntryValues,
    itemName: "TimeEntryValues",
  });
}
