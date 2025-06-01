// syncTasks.ts

import { fetchTasksSinceLastSync, Task } from "../../apis/tasks";
import { TASK_COLUMNS } from "../../schema/TASK_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";

// Fetch tasks from Rally since last sync
export async function getTasksFromRally(): Promise<Task[]> {
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Task);
    return await fetchTasksSinceLastSync(lastSyncTime);
  } catch (error) {
    console.error("Error fetching Tasks from Rally:", error);
    return [];
  }
}

// Upsert tasks into [rally].[Tasks] using MERGE
export async function upsertTasks(tasks: Task[]): Promise<void> {
  const pool = await dbPool;
  await ensureTableExists(pool, "rally", "Tasks", TASK_COLUMNS);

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

  await pool.request().bulk(tvp);
  console.log(`Bulk‐loaded ${tasks.length} tasks into [rally].[Tasks_Staging]`);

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
    .join(",\n      ");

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

  await pool.request().query(mergeSql);
  console.log(`Merged ${tasks.length} tasks from staging into [rally].[Tasks]`);

  await pool.request().query(`TRUNCATE TABLE [rally].[Tasks_Staging];`);
  console.log(`Truncated [rally].[Tasks_Staging]`);
}

// Delete tasks that have been deleted in Rally
export async function upsertDeletedTasks() {
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Task);
  if (!lastSyncTime) return;

  const pool = await dbPool;
  const deletedTasks: DeletedItem[] = await fetchDeletedItems(
    lastSyncTime,
    "Task"
  );

  if (deletedTasks.length > 0) {
    // log the deleted task OIDs for debugging
    console.log(
      `Found ${deletedTasks.length} deleted tasks since last sync:`,
      deletedTasks.map((item) => item.ItemOID).join(", ")
    );
    const deleteOids = deletedTasks.map((item) => item.ItemOID).join(", ");
    const deleteSql = `
            DELETE FROM [rally].[Tasks]
            WHERE rally_object_id IN (${deleteOids});
        `.trim();

    await pool.request().query(deleteSql);
    console.log(`Deleted ${deletedTasks.length} tasks from [rally].[Tasks]`);
  } else {
    console.log("No deleted tasks found since last sync.");
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncTasks(): Promise<void> {
  await runUpsertPipeline<Task>({
    fetchFn: getTasksFromRally,
    upsertFn: upsertTasks,
    deleteFn: upsertDeletedTasks,
    itemName: SYNC_ARTIFACTS.Task,
  });
}

// Run if executed directly
if (require.main === module) {
  getAndSyncTasks().catch((err) => {
    console.error("SyncTasks encountered an error:", err);
    process.exit(1);
  });
}
