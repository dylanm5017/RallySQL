// src/scripts/syncs/syncFeatures.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { Feature, fetchFeaturesSinceLastSync } from "../../apis/features";
import { FEATURE_COLUMNS } from "../../schema/FEATURE_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";

// Fetch features from Rally since last sync
export async function getFeaturesFromRally(): Promise<Feature[]> {
  logger.info("Fetching Features from Rally since last sync…");
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Feature);
    if (!lastSyncTime) {
      logger.warn(
        "No last sync date found for Features; returning empty list."
      );
      return [];
    }
    logger.debug(`Last sync date for Features: ${lastSyncTime.toISOString()}`);
    const features = await fetchFeaturesSinceLastSync(lastSyncTime);
    logger.info(`Fetched ${features.length} Features from Rally.`);
    return features;
  } catch (error) {
    logger.error("Error fetching Features from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// Upsert features into [rally].[Features] using MERGE
export async function upsertFeatures(features: Feature[]): Promise<void> {
  logger.info(
    `Starting upsert of ${features.length} Features into [rally].[Features]`
  );

  const pool = await dbPool;

  // Ensure the Features table exists
  try {
    logger.debug("Ensuring [rally].[Features] and staging table exist");
    await ensureTableExists(pool, "rally", "Features", FEATURE_COLUMNS);
    logger.info("[rally].[Features] is ready");
  } catch (err) {
    logger.error("Error ensuring Features table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const stagingFullName = "rally.Features_Staging";
  const tvp = new sql.Table(stagingFullName);

  // Add TVP columns
  for (const col of FEATURE_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[${stagingFullName}] TVP columns: ${FEATURE_COLUMNS.map(
      (c) => c.name
    ).join(", ")}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const feature of features) {
    const values = FEATURE_COLUMNS.map((col) => col.getValue(feature, now));
    tvp.rows.add(...values);
  }
  logger.debug(
    `[${stagingFullName}] Populated TVP with ${tvp.rows.length} rows.`
  );

  // Bulk load into staging
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${features.length} Features into [rally].[Features_Staging]`
    );
  } catch (bulkErr) {
    logger.error("Bulk load into Features_Staging failed:", {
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

  const nonKeyCols = FEATURE_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n            ");

  const allCols = FEATURE_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
    MERGE INTO [rally].[Features] AS Target
    USING [rally].[Features_Staging] AS Source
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
      `Merged ${features.length} Features from staging into [rally].[Features]`
    );
  } catch (mergeErr) {
    logger.error("Merge into Features failed:", {
      error: mergeErr instanceof Error ? mergeErr.stack : mergeErr,
    });
    throw mergeErr;
  }

  // Truncate staging
  try {
    await pool.request().query(`TRUNCATE TABLE [rally].[Features_Staging];`);
    logger.info(`Truncated [rally].[Features_Staging]`);
  } catch (truncateErr) {
    logger.error("Truncating Features_Staging failed:", {
      error: truncateErr instanceof Error ? truncateErr.stack : truncateErr,
    });
    throw truncateErr;
  }
}

// Delete features that have been deleted in Rally
export async function upsertDeletedFeatures(): Promise<void> {
  logger.info("Checking for deleted Features since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Feature);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Features; skipping deletion step.");
    return;
  }

  try {
    const pool = await dbPool;
    const deletedFeatures: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Feature"
    );

    logger.info(
      `Found ${deletedFeatures.length} deleted Features since last sync.`
    );
    if (deletedFeatures.length === 0) {
      logger.debug("No deleted Features to remove.");
      return;
    }

    const oids = deletedFeatures.map((item) => item.ItemOID);
    logger.debug(`Deleted Feature OIDs: ${oids.join(", ")}`);

    // Build and execute DELETE statement
    const deleteSql = `
      DELETE FROM [rally].[Features]
      WHERE rally_object_id IN (${oids.join(", ")});
    `.trim();

    await pool.request().query(deleteSql);
    logger.info(
      `Deleted ${deletedFeatures.length} Features from [rally].[Features]`
    );
  } catch (err) {
    logger.error("Error upserting deleted Features:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncFeatures(): Promise<void> {
  logger.info("Starting getAndSyncFeatures pipeline");
  await runUpsertPipeline<Feature>({
    fetchFn: getFeaturesFromRally,
    upsertFn: upsertFeatures,
    deleteFn: upsertDeletedFeatures,
    itemName: SYNC_ARTIFACTS.Feature,
  });
  logger.info("Completed getAndSyncFeatures pipeline");
}

// Run if executed directly
if (require.main === module) {
  getAndSyncFeatures().catch((err) => {
    logger.error("Sync features encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
