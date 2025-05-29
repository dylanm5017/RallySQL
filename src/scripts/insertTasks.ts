import { fetchAllTasks, fetchTasks, Task } from "../apis/tasks";
import { dbPool } from "../clients/dbClient";
import sql from "mssql";

// Retrieve the Tasks from Rally.
async function getTasksFromRally(): Promise<Task[]> {
  try {
    return await fetchAllTasks();
  } catch (error) {
    console.error("🚨 Error fetching tasks from Rally:", error);
    return [];
  }
}

// Log the retrieved tasks. Useful for debugging.
async function logtasks(): Promise<void> {
  const Tasks = await getTasksFromRally();
  if (Tasks.length > 0) {
    console.log("Retrieved Task from Rally:", Tasks);
  } else {
    console.log("No tasks found in Rally.");
  }
}

export async function bulkInsertTasks(tasks: Task[]): Promise<void> {
  const pool = await dbPool;

  // 1) Define a TVP (table‐valued parameter) matching [rally].[tasks]
  const tvp = new sql.Table("rally.Tasks");
  tvp.columns.add("rally_object_id", sql.BigInt, { nullable: false });
  tvp.columns.add("name", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("rally_formatted_id", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("TimeSpent", sql.Decimal(18, 2), { nullable: true });
  tvp.columns.add("Estimate", sql.Decimal(18, 2), { nullable: true });
  tvp.columns.add("ToDo", sql.Decimal(18, 2), { nullable: true });
  tvp.columns.add("WorkProduct", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("CreatedBy", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("Project", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("State", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("Iteration", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("c_Billable", sql.Bit, { nullable: true });
  tvp.columns.add("c_Meeting", sql.Bit, { nullable: true });
  tvp.columns.add("created_at", sql.DateTime2, {
    nullable: false,
  });
  tvp.columns.add("updated_at", sql.DateTime2, {
    nullable: false,
  });

  // 2) Load your data rows
  const now = new Date();
  for (const {
    ObjectID,
    Name,
    FormattedID,
    TimeSpent,
    Estimate,
    ToDo,
    WorkProduct,
    CreatedBy,
    Project,
    State,
    Iteration,
    c_Billable,
    c_Meeting,
  } of tasks) {
    tvp.rows.add(
      ObjectID, // bigint
      Name, // nvarchar(255)
      FormattedID, // nvarchar(255)
      TimeSpent ?? null, // decimal(18,2)
      Estimate ?? null, // decimal(18,2)
      ToDo ?? null, // decimal(18,2)
      WorkProduct ?? null, // nvarchar(255)
      CreatedBy ?? null, // nvarchar(255)
      Project ?? null, // nvarchar(255)
      State ?? null, // nvarchar(255)
      Iteration ?? null, // nvarchar(255)
      c_Billable ?? null, // bit
      c_Meeting ?? null, // bit
      now, // datetime2(3)
      now // datetime2(3)
    );
  }

  // 3) Fire the bulk operation
  await pool.request().bulk(tvp);
  console.log(`✅ Bulk‐loaded ${tasks.length} tasks into [rally].[tasks]`);
}

// Insert tasks into the database.
async function main() {
  try {
    console.log("⏳ Fetching all tasks from Rally…");
    const allTasks = await getTasksFromRally();

    if (allTasks.length === 0) {
      console.log("⚠️  No tasks found; nothing to insert.");
      return;
    }

    console.log(`🔎 ${allTasks.length} tasks retrieved. Starting bulk insert…`);
    await bulkInsertTasks(allTasks);

    console.log("🎉 Done!");
    process.exit(0);
  } catch (err) {
    console.error("🚨 Bulk‐load failed:", err);
    process.exit(1);
  }
}

main();

// Function calls
//logtasks();
