// src/scripts/syncs/syncInitiatives.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import {
  fetchInitiativesSinceLastSync,
  Initiative,
} from "../../apis/initiative";
import { INITIATIVE_COLUMNS } from "../../schema/INITIATIVE_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";

// Fetch initiatives from Rally since last sync
export async function getInitiativesFromRally(): Promise<Initiative[]> {
  logger.info("Fetching Initiatives from Rally since last sync…");
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Initiative);
    if (!lastSyncTime) {
      logger.warn(
        "No last sync date found for Initiatives; returning empty list."
      );
      return [];
    }
    logger.debug(
      `Last sync date for Initiatives: ${lastSyncTime.toISOString()}`
    );
    const initiatives = await fetchInitiativesSinceLastSync(lastSyncTime);
    logger.info(`Fetched ${initiatives.length} Initiatives from Rally.`);
    return initiatives;
  } catch (error) {
    logger.error("Error fetching Initiatives from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// Upsert initiatives into [rally].[Initiatives] using MERGE
export async function upsertInitiatives(
  initiatives: Initiative[]
): Promise<void> {
  logger.info(
    `Starting upsert of ${initiatives.length} Initiatives into [rally].[Initiatives]`
  );

  const pool = await dbPool;

  // Ensure the Initiatives table exists
  try {
    logger.debug("Ensuring [rally].[Initiatives] and staging table exist");
    await ensureTableExists(pool, "rally", "Initiatives", INITIATIVE_COLUMNS);
    logger.info("[rally].[Initiatives] is ready");
  } catch (err) {
    logger.error("Error ensuring Initiatives table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const stagingFullName = "rally.Initiatives_Staging";
  const tvp = new sql.Table(stagingFullName);

  // Add TVP columns
  for (const col of INITIATIVE_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[${stagingFullName}] TVP columns: ${INITIATIVE_COLUMNS.map(
      (c) => c.name
    ).join(", ")}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const initiative of initiatives) {
    const values = INITIATIVE_COLUMNS.map((col) =>
      col.getValue(initiative, now)
    );
    tvp.rows.add(...values);
  }
  logger.debug(
    `[${stagingFullName}] Populated TVP with ${tvp.rows.length} rows.`
  );

  // Bulk load into staging
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${initiatives.length} Initiatives into [rally].[Initiatives_Staging]`
    );
  } catch (bulkErr) {
    logger.error("Bulk load into Initiatives_Staging failed:", {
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

  const nonKeyCols = INITIATIVE_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n            ");

  const allCols = INITIATIVE_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
    MERGE INTO [rally].[Initiatives] AS Target
    USING [rally].[Initiatives_Staging] AS Source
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
      `Merged ${initiatives.length} Initiatives from staging into [rally].[Initiatives]`
    );
  } catch (mergeErr) {
    logger.error("Merge into Initiatives failed:", {
      error: mergeErr instanceof Error ? mergeErr.stack : mergeErr,
    });
    throw mergeErr;
  }

  // Truncate staging
  try {
    await pool.request().query(`TRUNCATE TABLE [rally].[Initiatives_Staging];`);
    logger.info(`Truncated [rally].[Initiatives_Staging]`);
  } catch (truncateErr) {
    logger.error("Truncating Initiatives_Staging failed:", {
      error: truncateErr instanceof Error ? truncateErr.stack : truncateErr,
    });
    throw truncateErr;
  }
}

// Delete initiatives that have been deleted in Rally
export async function upsertDeletedInitiatives(): Promise<void> {
  logger.info("Checking for deleted Initiatives since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Initiative);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Initiatives; skipping deletion step.");
    return;
  }

  try {
    const pool = await dbPool;
    const deletedInitiatives: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Portfolio Item"
    );

    logger.info(
      `Found ${deletedInitiatives.length} deleted Initiatives since last sync.`
    );
    if (deletedInitiatives.length === 0) {
      logger.debug("No deleted Initiatives to remove.");
      return;
    }

    const oids = deletedInitiatives.map((item) => item.ItemOID);
    logger.debug(`Deleted Initiative OIDs: ${oids.join(", ")}`);

    // Build and execute DELETE statement
    const deleteSql = `
      DELETE FROM [rally].[Initiatives]
      WHERE rally_object_id IN (${oids.join(", ")});
    `.trim();

    await pool.request().query(deleteSql);
    logger.info(
      `Deleted ${deletedInitiatives.length} Initiatives from [rally].[Initiatives]`
    );
  } catch (err) {
    logger.error("Error upserting deleted Initiatives:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncInitiatives(): Promise<void> {
  logger.info("Starting getAndSyncInitiatives pipeline");
  await runUpsertPipeline<Initiative>({
    fetchFn: getInitiativesFromRally,
    upsertFn: upsertInitiatives,
    deleteFn: upsertDeletedInitiatives,
    itemName: SYNC_ARTIFACTS.Initiative,
  });
  logger.info("Completed getAndSyncInitiatives pipeline");
}

// Run if executed directly
if (require.main === module) {
  getAndSyncInitiatives().catch((err) => {
    logger.error("Sync initiatives encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
