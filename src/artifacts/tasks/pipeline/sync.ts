import { fetchDeletedItems, type DeletedItem } from "../../../apis/deletedItems";
import logger from "../../../scripts/logger";
import { getLastSyncDate } from "../../../scripts/gets/getLastSyncDate";
import { SYNC_ARTIFACTS } from "../../../scripts/main";
import { runUpsertPipeline } from "../../../scripts/runners/upsertScriptRunner";
import { fetchTasksSinceLastSyncRaw } from "../fetch";
import { mapRallyTasks } from "../map";
import { adaptTasksToMysqlRows } from "../mysql/adapter";
import { deleteTasksByRallyObjectIds, writeTasks } from "../mysql/writer";
import type { MappedTask } from "../types";

export async function getTasksFromRally(): Promise<MappedTask[]> {
  logger.info("Fetching Tasks from Rally since last sync...");

  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Task);
    if (!lastSyncTime) {
      logger.warn("No last sync date found for Tasks; returning empty list.");
      return [];
    }

    logger.debug(`Last sync date for Tasks: ${lastSyncTime.toISOString()}`);
    const rawTasks = await fetchTasksSinceLastSyncRaw(lastSyncTime);
    const tasks = mapRallyTasks(rawTasks);

    logger.info(`Fetched ${tasks.length} Tasks from Rally.`);
    return tasks;
  } catch (error) {
    logger.error("Error fetching Tasks from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function upsertTasks(tasks: MappedTask[]): Promise<void> {
  const rows = adaptTasksToMysqlRows(tasks);
  await writeTasks(rows);
}

export async function upsertDeletedTasks(): Promise<void> {
  logger.info("Checking for deleted Tasks since last sync...");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Task);

  if (!lastSyncTime) {
    logger.warn("No last sync time for Tasks; skipping deletion step.");
    return;
  }

  try {
    const deletedTasks: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Task"
    );

    logger.info(`Found ${deletedTasks.length} deleted Tasks since last sync.`);

    const rallyObjectIds = deletedTasks.map((item) => item.ItemOID);
    if (rallyObjectIds.length === 0) {
      logger.debug("No deleted Tasks to remove.");
      return;
    }

    logger.debug(`Deleted Task OIDs: ${rallyObjectIds.join(", ")}`);
    await deleteTasksByRallyObjectIds(rallyObjectIds);
  } catch (err) {
    logger.error("Error upserting deleted Tasks:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncTasks(): Promise<void> {
  logger.info("Starting getAndSyncTasks pipeline");
  await runUpsertPipeline<MappedTask>({
    fetchFn: getTasksFromRally,
    upsertFn: upsertTasks,
    deleteFn: upsertDeletedTasks,
    itemName: SYNC_ARTIFACTS.Task,
  });
  logger.info("Completed getAndSyncTasks pipeline");
}
