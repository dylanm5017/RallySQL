// src/scripts/syncs/syncEpics.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";

import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { Epic, fetchEpicsSinceLastSync } from "../../apis/epics";
import { EPIC_COLUMNS } from "../../schema/EPIC_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";

// Fetch epics from Rally since last sync
export async function getEpicsFromRally(): Promise<Epic[]> {
  logger.info("Fetching Epics from Rally since last sync…");
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Epic);
    if (!lastSyncTime) {
      logger.warn("No last sync date found for Epics; returning empty list.");
      return [];
    }
    logger.debug(`Last sync date for Epics: ${lastSyncTime.toISOString()}`);
    const epics = await fetchEpicsSinceLastSync(lastSyncTime);
    logger.info(`Fetched ${epics.length} Epics from Rally.`);
    return epics;
  } catch (error) {
    logger.error("Error fetching Epics from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// Upsert epics into [rally].[Epics] using MERGE
export async function upsertEpics(epics: Epic[]): Promise<void> {
  logger.info(`Starting upsert of ${epics.length} Epics into [rally].[Epics]`);

  const pool = await dbPool;

  // Ensure the Epics table exists
  try {
    logger.debug("Ensuring [rally].[Epics] and staging table exist");
    await ensureTableExists(pool, "rally", "Epics", EPIC_COLUMNS);
    logger.info("[rally].[Epics] is ready");
  } catch (err) {
    logger.error("Error ensuring Epics table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const stagingFullName = "rally.Epics_Staging";
  const tvp = new sql.Table(stagingFullName);

  // Add TVP columns
  for (const col of EPIC_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[${stagingFullName}] TVP columns: ${EPIC_COLUMNS.map((c) => c.name).join(
      ", "
    )}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const epic of epics) {
    const values = EPIC_COLUMNS.map((col) => col.getValue(epic, now));
    tvp.rows.add(...values);
  }
  logger.debug(
    `[${stagingFullName}] Populated TVP with ${tvp.rows.length} rows.`
  );

  // Bulk load into staging
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${epics.length} Epics into [rally].[Epics_Staging]`
    );
  } catch (bulkErr) {
    logger.error("Bulk load into Epics_Staging failed:", {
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

  const nonKeyCols = EPIC_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n            ");

  const allCols = EPIC_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
    MERGE INTO [rally].[Epics] AS Target
    USING [rally].[Epics_Staging] AS Source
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
      `Merged ${epics.length} Epics from staging into [rally].[Epics]`
    );
  } catch (mergeErr) {
    logger.error("Merge into Epics failed:", {
      error: mergeErr instanceof Error ? mergeErr.stack : mergeErr,
    });
    throw mergeErr;
  }

  // Truncate staging
  try {
    await pool.request().query(`TRUNCATE TABLE [rally].[Epics_Staging];`);
    logger.info(`Truncated [rally].[Epics_Staging]`);
  } catch (truncateErr) {
    logger.error("Truncating Epics_Staging failed:", {
      error: truncateErr instanceof Error ? truncateErr.stack : truncateErr,
    });
    throw truncateErr;
  }
}

// Delete epics that have been deleted in Rally
export async function upsertDeletedEpics(): Promise<void> {
  logger.info("Checking for deleted Epics since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Epic);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Epics; skipping deletion step.");
    return;
  }

  try {
    const pool = await dbPool;
    const deletedEpics: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Portfolio Item"
    );

    logger.info(`Found ${deletedEpics.length} deleted Epics since last sync.`);
    if (deletedEpics.length === 0) {
      logger.debug("No deleted Epics to remove.");
      return;
    }

    const oids = deletedEpics.map((item) => item.ItemOID);
    logger.debug(`Deleted Epic OIDs: ${oids.join(", ")}`);

    // Build and execute DELETE statement
    const deleteSql = `
      DELETE FROM [rally].[Epics]
      WHERE rally_object_id IN (${oids.join(", ")});
    `.trim();

    await pool.request().query(deleteSql);
    logger.info(`Deleted ${deletedEpics.length} Epics from [rally].[Epics]`);
  } catch (err) {
    logger.error("Error upserting deleted Epics:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncEpics(): Promise<void> {
  logger.info("Starting getAndSyncEpics pipeline");
  await runUpsertPipeline<Epic>({
    fetchFn: getEpicsFromRally,
    upsertFn: upsertEpics,
    deleteFn: upsertDeletedEpics,
    itemName: SYNC_ARTIFACTS.Epic,
  });
  logger.info("Completed getAndSyncEpics pipeline");
}

// Run if executed directly
if (require.main === module) {
  getAndSyncEpics().catch((err) => {
    logger.error("Sync epics encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
