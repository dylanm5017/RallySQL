// SyncTasks.ts

import { fetchTasksSinceLastSync, Task } from "../../apis/tasks";
import { TASK_COLUMNS } from "../../schema/TASK_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";

// 1. exactly the same as before: retrieve all Tasks from Rally
export async function getTasksFromRally(): Promise<Task[]> {
  try {
    // fetch the last sync time from the database for Tasks
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Task);

    return await fetchTasksSinceLastSync(lastSyncTime);
  } catch (error) {
    console.error("Error fetching Tasks from Rally:", error);
    return [];
  }
}

/**
 * 2. Upsert all Tasks into [rally].[Tasks] using a dynamically generated MERGE statement.
 */
export async function upsertTasks(tasks: Task[]): Promise<void> {
  const pool = await dbPool;

  // 2a. Ensure the “main” table [rally].[Tasks] exists,
  //     and also ensure [rally].[Tasks_Staging] exists (same columns).
  await ensureTableExists(pool, "rally", "Tasks", TASK_COLUMNS);

  // 2b. Build an in‐memory TVP for the staging table
  //     By passing "rally.Tasks_Staging" into the constructor, .bulk(...) knows
  //     to insert directly into [rally].[Tasks_Staging].
  const stagingFullName = "rally.Tasks_Staging";
  const tvp = new sql.Table(stagingFullName);
  for (const col of TASK_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  const now = new Date();
  for (const task of tasks) {
    const values = TASK_COLUMNS.map((col) => col.getValue(task, now));
    tvp.rows.add(...values);
  }

  // 2c. Bulk‐load every row into [rally].[Tasks_Staging]
  await pool.request().bulk(tvp);
  console.log(`Bulk‐loaded ${tasks.length} tasks into [rally].[Tasks_Staging]`);

  // 2d. Dynamically construct a MERGE statement from staging → main.
  //     We use the same column definitions (TASK_COLUMNS) to build:
  //       - ON clause (matching key)
  //       - UPDATE SET (all non‐key columns)
  //       - INSERT (…) VALUES (all columns)
  const bracket = (s: string) => `[${s}]`;

  // Our only key is “rally_object_id”
  const keyCols = ["rally_object_id"];
  const keySet = new Set(keyCols);

  // 2d.1 ON clause: “Target.[rally_object_id] = Source.[rally_object_id]”
  const onClause = keyCols
    .map((k) => `Target.${bracket(k)} = Source.${bracket(k)}`)
    .join(" AND ");

  // 2d.2 UPDATE SET (every non‐key column):
  const nonKeyCols = TASK_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n      ");

  // 2d.3 INSERT (…) and VALUES (…)
  const allCols = TASK_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map((c) => bracket(c)).join(", ");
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
    VALUES (${insertVals})
  ;`.trim();

  // 2e. Execute the MERGE
  await pool.request().query(mergeSql);
  console.log(`Merged ${tasks.length} tasks from staging into [rally].[Tasks]`);

  // 2f. Truncate the staging table so it’s empty next time
  await pool.request().query(`TRUNCATE TABLE [rally].[Tasks_Staging];`);
  console.log(`Truncated [rally].[Tasks_Staging]`);
}
/**
 * 3. Kick off the “fetch & upsert” pipeline by wiring in our new runner
 */
export async function getAndSyncTasks(): Promise<void> {
  await runUpsertPipeline<Task>({
    fetchFn: getTasksFromRally,
    upsertFn: upsertTasks,
    itemName: SYNC_ARTIFACTS.Task,
  });
}

// If you run this file directly (e.g. `ts-node SyncTasks.ts`), kick off the sync:
if (require.main === module) {
  getAndSyncTasks().catch((err) => {
    console.error("SyncTasks encountered an error:", err);
    process.exit(1);
  });
}
