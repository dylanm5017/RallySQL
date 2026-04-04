import logger from "../../../scripts/logger";
import { runPipeline } from "../../../scripts/runners/insertScriptRunner";
import { fetchAllTimeEntryItemsRaw } from "../fetch";
import { mapRallyTimeEntryItems } from "../map";
import { adaptTimeEntryItemsToMysqlRows } from "../mysql/adapter";
import { writeTimeEntryItems } from "../mysql/writer";
import type { MappedTimeEntryItem } from "../types";

export async function getTimeEntryItemsFromRally(): Promise<MappedTimeEntryItem[]> {
  logger.info("Fetching TimeEntryItems from Rally...");

  try {
    const rawItems = await fetchAllTimeEntryItemsRaw();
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

export async function bulkInsertTimeEntryItems(
  items: MappedTimeEntryItem[]
): Promise<void> {
  const rows = adaptTimeEntryItemsToMysqlRows(items);
  await writeTimeEntryItems(rows);
}

export async function getAndInsertTimeEntryItems(): Promise<void> {
  await runPipeline<MappedTimeEntryItem>({
    fetchFn: getTimeEntryItemsFromRally,
    insertFn: bulkInsertTimeEntryItems,
    itemName: "TimeEntryItems",
  });
}
