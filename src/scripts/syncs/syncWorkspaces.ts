// src/scripts/syncs/syncWorkspaces.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { fetchWorkspaces, Workspace } from "../../apis/workspaces";
import { WORKSPACE_COLUMNS } from "../../schema/WORKSPACE_COLUMNS";

// Fetch all workspaces from Rally (full refresh)
export async function getWorkspacesFromRally(): Promise<Workspace[]> {
  logger.info("Fetching Workspaces from Rally for upsert…");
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

// Upsert workspaces into [rally].[Workspaces] using MERGE
export async function upsertWorkspaces(workspaces: Workspace[]): Promise<void> {
  logger.info(
    `Starting upsert of ${workspaces.length} Workspaces into [rally].[Workspaces]`
  );

  const pool = await dbPool;

  // Ensure the Workspaces table exists
  try {
    logger.debug("Ensuring [rally].[Workspaces] and staging table exist");
    await ensureTableExists(pool, "rally", "Workspaces", WORKSPACE_COLUMNS);
    logger.info("[rally].[Workspaces] is ready");
  } catch (err) {
    logger.error("Error ensuring Workspaces table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const stagingFullName = "rally.Workspaces_Staging";
  const tvp = new sql.Table(stagingFullName);

  // Add TVP columns
  for (const col of WORKSPACE_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[${stagingFullName}] TVP columns: ${WORKSPACE_COLUMNS.map(
      (c) => c.name
    ).join(", ")}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const workspace of workspaces) {
    const values = WORKSPACE_COLUMNS.map((col) => col.getValue(workspace, now));
    tvp.rows.add(...values);
  }
  logger.debug(
    `[${stagingFullName}] Populated TVP with ${tvp.rows.length} rows.`
  );

  // Bulk load into staging
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${workspaces.length} Workspaces into [rally].[Workspaces_Staging]`
    );
  } catch (bulkErr) {
    logger.error("Bulk load into Workspaces_Staging failed:", {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });
    throw bulkErr;
  }

  // Build MERGE statement
  const bracket = (s: string) => `[${s}]`;
  const keyCols = ["rally_object_id"];
  const keySet = new Set(keyCols);

  const onClause = keyCols
    .map((k) => `Target.${bracket(k)} = Source.${bracket(k)}`)
    .join(" AND ");

  const nonKeyCols = WORKSPACE_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n            ");

  const allCols = WORKSPACE_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
    MERGE INTO [rally].[Workspaces] AS Target
    USING [rally].[Workspaces_Staging] AS Source
      ON ${onClause}
    WHEN MATCHED THEN
      UPDATE SET
            ${updateClause}
    WHEN NOT MATCHED BY TARGET THEN
      INSERT (${insertColsBr})
      VALUES (${insertVals});
  `.trim();

  // Execute MERGE
  try {
    await pool.request().query(mergeSql);
    logger.info(
      `Merged ${workspaces.length} Workspaces from staging into [rally].[Workspaces]`
    );
  } catch (mergeErr) {
    logger.error("Merge into Workspaces failed:", {
      error: mergeErr instanceof Error ? mergeErr.stack : mergeErr,
    });
    throw mergeErr;
  }

  // Truncate staging
  try {
    await pool.request().query(`TRUNCATE TABLE [rally].[Workspaces_Staging];`);
    logger.info(`Truncated [rally].[Workspaces_Staging]`);
  } catch (truncateErr) {
    logger.error("Truncating Workspaces_Staging failed:", {
      error: truncateErr instanceof Error ? truncateErr.stack : truncateErr,
    });
    throw truncateErr;
  }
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
    const pool = await dbPool;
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

    // Build and execute DELETE statement
    const deleteSql = `
      DELETE FROM [rally].[Workspaces]
      WHERE rally_object_id IN (${oids.join(", ")});
    `.trim();

    await pool.request().query(deleteSql);
    logger.info(
      `Deleted ${deletedWorkspaces.length} Workspaces from [rally].[Workspaces]`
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
