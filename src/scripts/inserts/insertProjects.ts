import { fetchProjects } from "../../apis/projects";
import { PROJECT_COLUMNS } from "../../schema/PROJECT_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Projects from Rally
export async function getProjectsFromRally(): Promise<any[]> {
  try {
    return await fetchProjects();
  } catch (error) {
    console.error("Error fetching Projects from Rally:", error);
    return [];
  }
}

export async function bulkInsertProjects(projects: any[]): Promise<void> {
  const pool = await dbPool;

  // Ensure the Projects table exists
  await ensureTableExists(pool, "rally", "Projects", PROJECT_COLUMNS);

  const tvp = new sql.Table("rally.Projects");

  for (const col of PROJECT_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }

  const now = new Date();
  for (const project of projects) {
    const values = PROJECT_COLUMNS.map((col) => col.getValue(project, now));
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(
    `Bulk‐loaded ${projects.length} projects into [rally].[Projects]`
  );
}

// Kick off the pipeline with our shared helper:
export async function getAndInsertProjects(): Promise<void> {
  await runPipeline<any>({
    fetchFn: getProjectsFromRally,
    insertFn: bulkInsertProjects,
    itemName: "Projects",
  });
}
