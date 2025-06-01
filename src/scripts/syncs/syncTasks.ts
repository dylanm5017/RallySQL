// src/scripts/syncs/syncTasks.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { fetchTasksSinceLastSync, Task } from "../../apis/tasks";
import { TASK_COLUMNS } from "../../schema/TASK_COLUMNS";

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
    const tasks = await fetchTasksSinceLastSync(lastSyncTime);
    logger.info(`Fetched ${tasks.length} Tasks from Rally.`);
    return tasks;
  } catch (error) {
    logger.error("Error fetching Tasks from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// Upsert tasks into [rally].[Tasks] using MERGE
export async function upsertTasks(tasks: Task[]): Promise<void> {
  logger.info(`Starting upsert of ${tasks.length} Tasks into [rally].[Tasks]`);

  const pool = await dbPool;

  // Ensure the Tasks table exists
  try {
    logger.debug("Ensuring [rally].[Tasks] and staging table exist");
    await ensureTableExists(pool, "rally", "Tasks", TASK_COLUMNS);
    logger.info("[rally].[Tasks] is ready");
  } catch (err) {
    logger.error("Error ensuring Tasks table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const stagingFullName = "rally.Tasks_Staging";
  const tvp = new sql.Table(stagingFullName);

  // Add TVP columns
  for (const col of TASK_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[${stagingFullName}] TVP columns: ${TASK_COLUMNS.map((c) => c.name).join(
      ", "
    )}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const task of tasks) {
    const values = TASK_COLUMNS.map((col) => col.getValue(task, now));
    tvp.rows.add(...values);
  }
  logger.debug(
    `[${stagingFullName}] Populated TVP with ${tvp.rows.length} rows.`
  );

  // Bulk load into staging
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${tasks.length} Tasks into [rally].[Tasks_Staging]`
    );
  } catch (bulkErr) {
    logger.error("Bulk load into Tasks_Staging failed:", {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });
    throw bulkErr;
  }

  // Build MERGE statement
  const bracket = (s: string) => `[${s}]`;
  const keyCols = ["rally_object_id"];
  const keySet = new Set(keyCols);

  const onClause = keyCols
    .map((k) => `Target.${bracket(k)} = Source.${bracket(k)}`)
    .join(" AND ");

  const nonKeyCols = TASK_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n            ");

  const allCols = TASK_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
    MERGE INTO [rally].[Tasks] AS Target
    USING [rally].[Tasks_Staging] AS Source
      ON ${onClause}
    WHEN MATCHED THEN
      UPDATE SET
            ${updateClause}
    WHEN NOT MATCHED BY TARGET THEN
      INSERT (${insertColsBr})
      VALUES (${insertVals});
  `.trim();

  // Execute MERGE
  try {
    await pool.request().query(mergeSql);
    logger.info(
      `Merged ${tasks.length} Tasks from staging into [rally].[Tasks]`
    );
  } catch (mergeErr) {
    logger.error("Merge into Tasks failed:", {
      error: mergeErr instanceof Error ? mergeErr.stack : mergeErr,
    });
    throw mergeErr;
  }

  // Truncate staging
  try {
    await pool.request().query(`TRUNCATE TABLE [rally].[Tasks_Staging];`);
    logger.info(`Truncated [rally].[Tasks_Staging]`);
  } catch (truncateErr) {
    logger.error("Truncating Tasks_Staging failed:", {
      error: truncateErr instanceof Error ? truncateErr.stack : truncateErr,
    });
    throw truncateErr;
  }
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
    const pool = await dbPool;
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

    // Build and execute DELETE statement
    const deleteSql = `
      DELETE FROM [rally].[Tasks]
      WHERE rally_object_id IN (${oids.join(", ")});
    `.trim();

    await pool.request().query(deleteSql);
    logger.info(`Deleted ${deletedTasks.length} Tasks from [rally].[Tasks]`);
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
