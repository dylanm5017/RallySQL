// src/scripts/inserts/getAndInsertWorkspaces.ts

import logger from "../logger";
import { fetchWorkspaces, Workspace } from "../../apis/workspaces";
import { WORKSPACE_COLUMNS } from "../../schema/WORKSPACE_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Workspaces from Rally
export async function getWorkspacesFromRally(): Promise<Workspace[]> {
  logger.info("Fetching Workspaces from Rally…");
  try {
    const workspaces = await fetchWorkspaces();
    logger.info(`Fetched ${workspaces.length} Workspaces from Rally.`);
    return workspaces;
  } catch (error) {
    logger.error("Error fetching Workspaces from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertWorkspaces(
  workspaces: Workspace[]
): Promise<void> {
  logger.info(
    `Starting bulk insert of ${workspaces.length} Workspaces into [rally].[Workspaces]`
  );

  const pool = await dbPool;

  // Ensure main and staging tables exist
  try {
    logger.debug("Ensuring [rally].[Workspaces] and staging table exist");
    await ensureTableExists(pool, "rally", "Workspaces", WORKSPACE_COLUMNS);
    logger.info("[rally].[Workspaces] is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Workspaces:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // Build the TVP
  const tvp = new sql.Table("rally.Workspaces");
  for (const col of WORKSPACE_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[rally.Workspaces] TVP columns: ${WORKSPACE_COLUMNS.map(
      (c) => c.name
    ).join(", ")}`
  );

  // Add rows to TVP
  const now = new Date();
  for (const workspace of workspaces) {
    const values = WORKSPACE_COLUMNS.map((col) => col.getValue(workspace, now));
    tvp.rows.add(...values);
  }
  logger.debug(
    `[rally.Workspaces] Populated TVP with ${tvp.rows.length} rows.`
  );

  // Execute bulk insert
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${workspaces.length} Workspaces into [rally].[Workspaces]`
    );
  } catch (bulkErr) {
    logger.error("Bulk insert into [rally].[Workspaces] failed:", {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });
    throw bulkErr;
  }
}

// Export function to fetch and insert Workspaces
export async function getAndInsertWorkspaces(): Promise<void> {
  await runPipeline<Workspace>({
    fetchFn: getWorkspacesFromRally,
    insertFn: bulkInsertWorkspaces,
    itemName: "Workspaces",
  });
}
