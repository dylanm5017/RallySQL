// src/scripts/inserts/getAndInsertFeatures.ts

import logger from "../logger";
import { fetchAllFeatures, Feature } from "../../apis/features";
import { FEATURE_COLUMNS } from "../../schema/FEATURE_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Features from Rally
export async function getFeaturesFromRally(): Promise<Feature[]> {
  logger.info("Fetching Features from Rally…");
  try {
    const features = await fetchAllFeatures();
    logger.info(`Fetched ${features.length} Features from Rally.`);
    return features;
  } catch (error) {
    logger.error("Error fetching Features from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertFeatures(features: Feature[]): Promise<void> {
  logger.info(
    `Starting bulk insert of ${features.length} Features into [rally].[Features]`
  );

  const pool = await dbPool;

  // Ensure the Features table exists
  try {
    logger.debug("Ensuring [rally].[Features] and staging table exist");
    await ensureTableExists(pool, "rally", "Features", FEATURE_COLUMNS);
    logger.info("[rally].[Features] is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Features:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // Build the TVP
  const tvp = new sql.Table("rally.Features");
  for (const col of FEATURE_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[rally.Features] TVP columns: ${FEATURE_COLUMNS.map((c) => c.name).join(
      ", "
    )}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const feature of features) {
    const values = FEATURE_COLUMNS.map((col) => col.getValue(feature, now));
    tvp.rows.add(...values);
  }
  logger.debug(`[rally.Features] Populated TVP with ${tvp.rows.length} rows.`);

  // Execute bulk insert
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${features.length} Features into [rally].[Features]`
    );
  } catch (bulkErr) {
    logger.error("Bulk insert into [rally].[Features] failed:", {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });
    throw bulkErr;
  }
}

export async function getAndInsertFeatures(): Promise<void> {
  await runPipeline<Feature>({
    fetchFn: getFeaturesFromRally,
    insertFn: bulkInsertFeatures,
    itemName: "Features",
  });
}
