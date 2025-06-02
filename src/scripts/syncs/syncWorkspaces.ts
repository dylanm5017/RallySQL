// src/scripts/syncs/syncWorkspaces.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { fetchWorkspaces, Workspace } from "../../apis/workspaces";
import { WORKSPACE_COLUMNS } from "../../schema/WORKSPACE_COLUMNS";
import { chunkArray } from "../utils/chunkArray";
import { fetchWithRetry } from "../../apis/fetchUtils";

const CHUNK_SIZE = 1000;

// Fetch all workspaces from Rally (full refresh)
export async function getWorkspacesFromRally(): Promise<Workspace[]> {
  logger.info("Fetching Workspaces from Rally for upsert…");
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

// Upsert workspaces into rally.Workspaces using chunked ON DUPLICATE KEY UPDATE
export async function upsertWorkspaces(workspaces: Workspace[]): Promise<void> {
  logger.info(
    `Starting upsert of ${workspaces.length} Workspaces into rally.Workspaces`
  );

  const connection = await dbPool;

  // Ensure the Workspaces table exists
  try {
    logger.debug("Ensuring rally.Workspaces table exists");
    await ensureTableExists(
      connection,
      "rally",
      "Workspaces",
      WORKSPACE_COLUMNS
    );
    logger.info("rally.Workspaces is ready");
  } catch (err) {
    logger.error("Error ensuring Workspaces table exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const now = new Date();
  const columns = WORKSPACE_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const chunks = chunkArray(workspaces, CHUNK_SIZE);

  let totalUpserted = 0;

  for (const chunk of chunks) {
    const rows: any[][] = [];
    for (const workspace of chunk) {
      const values = WORKSPACE_COLUMNS.map((col) =>
        col.getValue(workspace, now)
      );
      rows.push(values);
    }
    if (!rows.length) continue;

    const sql = `
      INSERT INTO \`rally\`.\`Workspaces\` (${columns.join(", ")})
      VALUES ${rows.map(() => placeholders).join(",\n")}
      ON DUPLICATE KEY UPDATE
        ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
    `;
    const flatValues = rows.flat();

    try {
      await connection.query(sql, flatValues);
      totalUpserted += rows.length;
      logger.info(
        `Upserted chunk of ${rows.length} Workspaces (total so far: ${totalUpserted})`
      );
    } catch (bulkErr) {
      logger.error("Upsert into rally.Workspaces failed for a chunk:", {
        error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
      });
      throw bulkErr;
    }
  }

  logger.info(`Upserted ${totalUpserted} Workspaces into rally.Workspaces`);
}

// Delete workspaces that have been deleted in Rally
export async function upsertDeletedWorkspaces(): Promise<void> {
  logger.info("Checking for deleted Workspaces since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Workspace);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Workspaces; skipping deletion step.");
    return;
  }

  try {
    const connection = await dbPool;
    const deletedWorkspaces: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Workspace"
    );

    logger.info(
      `Found ${deletedWorkspaces.length} deleted Workspaces since last sync.`
    );
    if (deletedWorkspaces.length === 0) {
      logger.debug("No deleted Workspaces to remove.");
      return;
    }

    const oids = deletedWorkspaces.map((item) => item.ItemOID);
    logger.debug(`Deleted Workspace OIDs: ${oids.join(", ")}`);

    // Use parameterized query for deletion
    const placeholders = oids.map(() => "?").join(", ");
    const deleteSql = `
      DELETE FROM \`rally\`.\`Workspaces\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

    await connection.query(deleteSql, oids);
    logger.info(
      `Deleted ${deletedWorkspaces.length} Workspaces from rally.Workspaces`
    );
  } catch (err) {
    logger.error("Error upserting deleted Workspaces:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncWorkspaces(): Promise<void> {
  logger.info("Starting getAndSyncWorkspaces pipeline");
  await runUpsertPipeline<Workspace>({
    fetchFn: getWorkspacesFromRally,
    upsertFn: upsertWorkspaces,
    deleteFn: upsertDeletedWorkspaces,
    itemName: SYNC_ARTIFACTS.Workspace,
  });
  logger.info("Completed getAndSyncWorkspaces pipeline");
}

// Run if executed directly
if (require.main === module) {
  getAndSyncWorkspaces().catch((err) => {
    logger.error("Sync Workspaces encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
