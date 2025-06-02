// src/scripts/inserts/getAndInsertTasks.ts

import logger from "../logger";
import { fetchAllTasks, Task } from "../../apis/tasks";
import { TASK_COLUMNS } from "../../schema/TASK_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../runners/insertScriptRunner";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { bulkUpsertInChunks, chunkArray } from "../utils/dbUtils"; // <-- Make sure you have this util
import { fetchWithRetry } from "../../apis/fetchUtils";

// Retrieve the Tasks from Rally
export async function getTasksFromRally(): Promise<Task[]> {
  logger.info("Fetching Tasks from Rally…");
  try {
    const tasks = await fetchWithRetry(() => fetchAllTasks());
    logger.info(`Fetched ${tasks.length} Tasks from Rally.`);
    return tasks;
  } catch (error) {
    logger.error("Error fetching Tasks from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// CHUNK SIZE: Tune this as needed
const CHUNK_SIZE = 1000;

export async function bulkInsertTasks(tasks: Task[]): Promise<void> {
  logger.info(`Starting bulk insert of ${tasks.length} Tasks into rally.Tasks`);

  const connection = await dbPool;

  // Ensure the Tasks table exists
  try {
    logger.debug("Ensuring rally.Tasks and staging table exist");
    await ensureTableExists(connection, "rally", "Tasks", TASK_COLUMNS);
    logger.info("rally.Tasks is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Tasks:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!tasks.length) {
    logger.info("No Tasks to insert, skipping bulk insert.");
    return;
  }
  const now = new Date();

  await bulkUpsertInChunks<Task>({
    connection,
    table: "`rally`.`Tasks`",
    columns: TASK_COLUMNS.map((col) => col.name),
    getValues: (task) => TASK_COLUMNS.map((col) => col.getValue(task, now)),
    items: tasks,
  });
}

export async function getAndInsertTasks(): Promise<void> {
  await runPipeline<Task>({
    fetchFn: getTasksFromRally,
    insertFn: bulkInsertTasks,
    itemName: "Tasks",
  });
}
