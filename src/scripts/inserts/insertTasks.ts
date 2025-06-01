import { fetchAllTasks, Task } from "../../apis/tasks";
import { TASK_COLUMNS } from "../../schema/TASK_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Tasks from Rally
export async function getTasksFromRally(): Promise<Task[]> {
  try {
    return await fetchAllTasks();
  } catch (error) {
    console.error("Error fetching Tasks from Rally:", error);
    return [];
  }
}

export async function bulkInsertTasks(tasks: Task[]): Promise<void> {
  const pool = await dbPool;

  // Ensure the Tasks table exists
  await ensureTableExists(pool, "rally", "Tasks", TASK_COLUMNS);

  const tvp = new sql.Table("rally.Tasks");

  for (const col of TASK_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }

  const now = new Date();
  for (const task of tasks) {
    const values = TASK_COLUMNS.map((col) => col.getValue(task, now));
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(`Bulk‐loaded ${tasks.length} tasks into [rally].[Tasks]`);
}

export async function getAndInsertTasks(): Promise<void> {
  // Kick off the pipeline with our shared helper:
  await runPipeline<Task>({
    fetchFn: getTasksFromRally,
    insertFn: bulkInsertTasks,
    itemName: "Tasks",
  });
}
