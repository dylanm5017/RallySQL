import { fetchWorkspaces, Workspace } from "../../apis/workspaces";
import { WORKSPACE_COLUMNS } from "../../schema/WORKSPACE_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Workspaces from Rally
export async function getWorkspacesFromRally(): Promise<Workspace[]> {
  try {
    return await fetchWorkspaces();
  } catch (error) {
    console.error("Error fetching Workspaces from Rally:", error);
    return [];
  }
}

export async function bulkInsertWorkspaces(
  workspaces: Workspace[]
): Promise<void> {
  const pool = await dbPool;
  const tvp = new sql.Table("rally.Workspaces");

  await ensureTableExists(pool, "rally", "Workspaces", WORKSPACE_COLUMNS);

  for (const col of WORKSPACE_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }

  const now = new Date();
  for (const workspace of workspaces) {
    const values = WORKSPACE_COLUMNS.map((col) => col.getValue(workspace, now));
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(
    `Bulk‐loaded ${workspaces.length} workspaces into [rally].[Workspaces]`
  );
}

// export function to get and insert workspaces
// This function retrieves the Workspaces from Rally and inserts them into the database
export async function getAndInsertWorkspaces(): Promise<void> {
  {
    await runPipeline<Workspace>({
      fetchFn: getWorkspacesFromRally,
      insertFn: bulkInsertWorkspaces,
      itemName: "Workspaces",
    });
  }
}
