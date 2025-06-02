// src/scripts/syncs/syncTasks.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { fetchTasksSinceLastSync, Task } from "../../apis/tasks";
import { TASK_COLUMNS } from "../../schema/TASK_COLUMNS";
import { chunkArray } from "../utils/chunkArray";
import { fetchWithRetry } from "../../apis/fetchUtils";

const CHUNK_SIZE = 1000;

// Fetch tasks from Rally since last sync
export async function getTasksFromRally(): Promise<Task[]> {
  logger.info("Fetching Tasks from Rally since last sync…");
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Task);
    if (!lastSyncTime) {
      logger.warn("No last sync date found for Tasks; returning empty list.");
      return [];
    }
    logger.debug(`Last sync date for Tasks: ${lastSyncTime.toISOString()}`);
    const tasks = await fetchWithRetry(() =>
      fetchTasksSinceLastSync(lastSyncTime)
    );
    logger.info(`Fetched ${tasks.length} Tasks from Rally.`);
    return tasks;
  } catch (error) {
    logger.error("Error fetching Tasks from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// Upsert tasks into rally.Tasks using chunked ON DUPLICATE KEY UPDATE
export async function upsertTasks(tasks: Task[]): Promise<void> {
  logger.info(`Starting upsert of ${tasks.length} Tasks into rally.Tasks`);

  const connection = await dbPool;

  // Ensure the Tasks table exists
  try {
    logger.debug("Ensuring rally.Tasks table exists");
    await ensureTableExists(connection, "rally", "Tasks", TASK_COLUMNS);
    logger.info("rally.Tasks is ready");
  } catch (err) {
    logger.error("Error ensuring Tasks table exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const now = new Date();
  const columns = TASK_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const chunks = chunkArray(tasks, CHUNK_SIZE);

  let totalUpserted = 0;

  for (const chunk of chunks) {
    const rows: any[][] = [];
    for (const task of chunk) {
      const values = TASK_COLUMNS.map((col) => col.getValue(task, now));
      rows.push(values);
    }
    if (!rows.length) continue;

    const sql = `
      INSERT INTO \`rally\`.\`Tasks\` (${columns.join(", ")})
      VALUES ${rows.map(() => placeholders).join(",\n")}
      ON DUPLICATE KEY UPDATE
        ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
    `;
    const flatValues = rows.flat();

    try {
      await connection.query(sql, flatValues);
      totalUpserted += rows.length;
      logger.info(
        `Upserted chunk of ${rows.length} Tasks (total so far: ${totalUpserted})`
      );
    } catch (bulkErr) {
      logger.error("Upsert into rally.Tasks failed for a chunk:", {
        error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
      });
      throw bulkErr;
    }
  }

  logger.info(`Upserted ${totalUpserted} Tasks into rally.Tasks`);
}

// Delete tasks that have been deleted in Rally
export async function upsertDeletedTasks(): Promise<void> {
  logger.info("Checking for deleted Tasks since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Task);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Tasks; skipping deletion step.");
    return;
  }

  try {
    const connection = await dbPool;
    const deletedTasks: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Task"
    );

    logger.info(`Found ${deletedTasks.length} deleted Tasks since last sync.`);
    if (deletedTasks.length === 0) {
      logger.debug("No deleted Tasks to remove.");
      return;
    }

    const oids = deletedTasks.map((item) => item.ItemOID);
    logger.debug(`Deleted Task OIDs: ${oids.join(", ")}`);

    // Use parameterized query for deletion
    const placeholders = oids.map(() => "?").join(", ");
    const deleteSql = `
      DELETE FROM \`rally\`.\`Tasks\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

    await connection.query(deleteSql, oids);
    logger.info(`Deleted ${deletedTasks.length} Tasks from rally.Tasks`);
  } catch (err) {
    logger.error("Error upserting deleted Tasks:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncTasks(): Promise<void> {
  logger.info("Starting getAndSyncTasks pipeline");
  await runUpsertPipeline<Task>({
    fetchFn: getTasksFromRally,
    upsertFn: upsertTasks,
    deleteFn: upsertDeletedTasks,
    itemName: SYNC_ARTIFACTS.Task,
  });
  logger.info("Completed getAndSyncTasks pipeline");
}

// Run if executed directly
if (require.main === module) {
  getAndSyncTasks().catch((err) => {
    logger.error("Sync Tasks encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
