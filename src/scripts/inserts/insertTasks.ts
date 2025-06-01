// src/scripts/inserts/getAndInsertTasks.ts

import logger from "../logger";
import { fetchAllTasks, Task } from "../../apis/tasks";
import { TASK_COLUMNS } from "../../schema/TASK_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Tasks from Rally
export async function getTasksFromRally(): Promise<Task[]> {
  logger.info("Fetching Tasks from Rally…");
  try {
    const tasks = await fetchAllTasks();
    logger.info(`Fetched ${tasks.length} Tasks from Rally.`);
    return tasks;
  } catch (error) {
    logger.error("Error fetching Tasks from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertTasks(tasks: Task[]): Promise<void> {
  logger.info(
    `Starting bulk insert of ${tasks.length} Tasks into [rally].[Tasks]`
  );

  const pool = await dbPool;

  // Ensure the Tasks table exists
  try {
    logger.debug("Ensuring [rally].[Tasks] and staging table exist");
    await ensureTableExists(pool, "rally", "Tasks", TASK_COLUMNS);
    logger.info("[rally].[Tasks] is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Tasks:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // Build the TVP
  const tvp = new sql.Table("rally.Tasks");
  for (const col of TASK_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[rally.Tasks] TVP columns: ${TASK_COLUMNS.map((c) => c.name).join(", ")}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const task of tasks) {
    const values = TASK_COLUMNS.map((col) => col.getValue(task, now));
    tvp.rows.add(...values);
  }
  logger.debug(`[rally.Tasks] Populated TVP with ${tvp.rows.length} rows.`);

  // Execute bulk insert
  try {
    await pool.request().bulk(tvp);
    logger.info(`Bulk‐loaded ${tasks.length} Tasks into [rally].[Tasks]`);
  } catch (bulkErr) {
    logger.error("Bulk insert into [rally].[Tasks] failed:", {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });
    throw bulkErr;
  }
}

export async function getAndInsertTasks(): Promise<void> {
  await runPipeline<Task>({
    fetchFn: getTasksFromRally,
    insertFn: bulkInsertTasks,
    itemName: "Tasks",
  });
}
