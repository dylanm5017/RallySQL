// src/scripts/inserts/getAndInsertWorkspaces.ts

import logger from "../logger";
import { fetchWorkspaces, Workspace } from "../../apis/workspaces";
import { WORKSPACE_COLUMNS } from "../../schema/WORKSPACE_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../runners/insertScriptRunner";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { fetchWithRetry } from "../../apis/fetchUtils";
import { bulkUpsertInChunks } from "../utils/dbUtils";

// Retrieve the Workspaces from Rally
export async function getWorkspacesFromRally(): Promise<Workspace[]> {
  logger.info("Fetching Workspaces from Rally…");
  try {
    const workspaces = await fetchWithRetry(() => fetchWorkspaces());
    logger.info(`Fetched ${workspaces.length} Workspaces from Rally.`);
    return workspaces;
  } catch (error) {
    logger.error("Error fetching Workspaces from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// Bulk insert implementation for MySQL
export async function bulkInsertWorkspaces(
  workspaces: Workspace[]
): Promise<void> {
  logger.info(
    `Starting bulk insert of ${workspaces.length} Workspaces into rally.Workspaces`
  );
  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.Workspaces and staging table exist");
    await ensureTableExists(
      connection,
      "rally",
      "Workspaces",
      WORKSPACE_COLUMNS
    );
    logger.info("rally.Workspaces is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Workspaces:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const now = new Date();
  await bulkUpsertInChunks<Workspace>({
    connection,
    table: "`rally`.`Workspaces`", // backticks for MySQL
    columns: WORKSPACE_COLUMNS.map((col) => col.name),
    getValues: (workspace) =>
      WORKSPACE_COLUMNS.map((col) => col.getValue(workspace, now)),
    items: workspaces,
    chunkSize: 1000,
  });
}
// Export function to fetch and insert Workspaces
export async function getAndInsertWorkspaces(): Promise<void> {
  await runPipeline<Workspace>({
    fetchFn: getWorkspacesFromRally,
    insertFn: bulkInsertWorkspaces,
    itemName: "Workspaces",
  });
}
