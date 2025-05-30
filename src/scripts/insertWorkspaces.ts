import { fetchWorkspaces, Workspace } from "../apis/workspaces";
import {
  SQL_CREATE_WORKSPACE_TABLE,
  WORKSPACE_COLUMNS,
} from "../schema/WORKSPACE_COLUMNS";
import { dbPool } from "../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "./scriptRunner";

// Retrieve the Workspaces from Rally
export async function getWorkspacesFromRally(): Promise<Workspace[]> {
  try {
    return await fetchWorkspaces();
  } catch (error) {
    console.error("🚨 Error fetching Workspaces from Rally:", error);
    return [];
  }
}

export async function bulkInsertWorkspaces(
  workspaces: Workspace[]
): Promise<void> {
  const pool = await dbPool;
  const tvp = new sql.Table("rally.Workspaces");

  console.log();

  // Log if the workspace table exist
  const tableExists = await pool
    .request()
    .query(
      "SELECT * FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'Workspaces'"
    );
  if (tableExists.recordset.length === 0) {
    console.error("🚨 [rally].[Workspaces] table does not exist!");

    // Create the table if it doesn't exist
    await pool.request().query(SQL_CREATE_WORKSPACE_TABLE);
    console.log("✅ Created [rally].[Workspaces] table.");
    return;
  }
  // process exit for debugging
  console.log(
    `🔄 Preparing to bulk insert ${workspaces.length} workspaces into [rally].[Workspaces]`
  );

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
    `✅ Bulk‐loaded ${workspaces.length} workspaces into [rally].[Workspaces]`
  );
}

// Kick off the pipeline with our shared helper:
runPipeline<Workspace>({
  fetchFn: getWorkspacesFromRally,
  insertFn: bulkInsertWorkspaces,
  itemName: "Workspaces",
});


