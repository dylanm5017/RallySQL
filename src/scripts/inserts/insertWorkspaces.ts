// src/scripts/inserts/getAndInsertWorkspaces.ts

import logger from "../logger";
import { fetchWorkspaces, Workspace } from "../../apis/workspaces";
import { WORKSPACE_COLUMNS } from "../../schema/WORKSPACE_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";
import { fetchWithRetry } from "../../apis/fetchUtils";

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

  // Ensure main and staging tables exist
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

  // Prepare insert statement
  const now = new Date();
  const columns = WORKSPACE_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const values: any[] = [];
  const rows: any[][] = [];

  for (const workspace of workspaces) {
    const row = WORKSPACE_COLUMNS.map((col) => col.getValue(workspace, now));
    rows.push(row);
  }

  // Flatten for mysql2 bulk insert
  rows.forEach((row) => values.push(...row));

  const sql = `
    INSERT INTO rally.Workspaces (${columns.join(", ")})
    VALUES ${rows.map(() => placeholders).join(",\n")}
    ON DUPLICATE KEY UPDATE
      ${columns.map((col) => `${col} = VALUES(${col})`).join(", ")}
  `;

  // Execute bulk insert
  try {
    await connection.query(sql, values);
    logger.info(
      `Bulk‐loaded ${workspaces.length} Workspaces into rally.Workspaces`
    );
  } catch (bulkErr) {
    logger.error("Bulk insert into rally.Workspaces failed:", {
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
