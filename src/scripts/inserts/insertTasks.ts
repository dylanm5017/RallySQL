// src/scripts/inserts/getAndInsertTasks.ts

import logger from "../logger";
import { fetchAllTasks, Task } from "../../apis/tasks";
import { TASK_COLUMNS } from "../../schema/TASK_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";
import { chunkArray } from "../utils/chunkArray"; // <-- Make sure you have this util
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

  const now = new Date();
  const columns = TASK_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const taskChunks = chunkArray(tasks, CHUNK_SIZE);

  let totalInserted = 0;

  for (const chunk of taskChunks) {
    const rows: any[][] = [];
    for (const task of chunk) {
      const values = TASK_COLUMNS.map((col) => col.getValue(task, now));
      rows.push(values);
    }
    if (rows.length === 0) continue;

    const sql = `
      INSERT INTO \`rally\`.\`Tasks\` (${columns.join(", ")})
      VALUES ${rows.map(() => placeholders).join(",\n")}
      ON DUPLICATE KEY UPDATE
        ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
    `;
    const flatValues = rows.flat();

    try {
      await connection.query(sql, flatValues);
      totalInserted += rows.length;
      logger.info(
        `Inserted chunk of ${rows.length} Tasks (total so far: ${totalInserted})`
      );
    } catch (bulkErr) {
      logger.error("Bulk insert into rally.Tasks failed for a chunk:", {
        error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
      });
      throw bulkErr;
    }
  }

  logger.info(`Bulk‐loaded ${totalInserted} Tasks into rally.Tasks`);
}

export async function getAndInsertTasks(): Promise<void> {
  await runPipeline<Task>({
    fetchFn: getTasksFromRally,
    insertFn: bulkInsertTasks,
    itemName: "Tasks",
  });
}
