import logger from "../../../scripts/logger";
import { runPipeline } from "../../../scripts/runners/insertScriptRunner";
import { fetchAllTasksRaw } from "../fetch";
import { mapRallyTasks } from "../map";
import { adaptTasksToMysqlRows } from "../mysql/adapter";
import { writeTasks } from "../mysql/writer";
import type { MappedTask } from "../types";

export async function getTasksFromRally(): Promise<MappedTask[]> {
  logger.info("Fetching Tasks from Rally...");

  try {
    const rawTasks = await fetchAllTasksRaw();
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

export async function bulkInsertTasks(tasks: MappedTask[]): Promise<void> {
  const rows = adaptTasksToMysqlRows(tasks);
  await writeTasks(rows);
}

export async function getAndInsertTasks(): Promise<void> {
  await runPipeline<MappedTask>({
    fetchFn: getTasksFromRally,
    insertFn: bulkInsertTasks,
    itemName: "Tasks",
  });
}
