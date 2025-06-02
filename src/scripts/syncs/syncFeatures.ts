// src/scripts/syncs/syncFeatures.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { Feature, fetchFeaturesSinceLastSync } from "../../apis/features";
import { FEATURE_COLUMNS } from "../../schema/FEATURE_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { chunkArray } from "../utils/chunkArray";
import { fetchWithRetry } from "../../apis/fetchUtils";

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
    const features = await fetchWithRetry(() =>
      fetchFeaturesSinceLastSync(lastSyncTime)
    );
    logger.info(`Fetched ${features.length} Features from Rally.`);
    return features;
  } catch (error) {
    logger.error("Error fetching Features from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// CHUNK SIZE: Tweak if needed
const CHUNK_SIZE = 1000;

// Upsert features into rally.Features using chunked ON DUPLICATE KEY UPDATE
export async function upsertFeatures(features: Feature[]): Promise<void> {
  logger.info(
    `Starting upsert of ${features.length} Features into rally.Features`
  );

  const connection = await dbPool;

  // Ensure the Features table exists
  try {
    logger.debug("Ensuring rally.Features and staging table exist");
    await ensureTableExists(connection, "rally", "Features", FEATURE_COLUMNS);
    logger.info("rally.Features is ready");
  } catch (err) {
    logger.error("Error ensuring Features table exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const now = new Date();
  const columns = FEATURE_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const chunks = chunkArray(features, CHUNK_SIZE);

  let totalUpserted = 0;

  for (const chunk of chunks) {
    const rows: any[][] = [];
    for (const feature of chunk) {
      const values = FEATURE_COLUMNS.map((col) => col.getValue(feature, now));
      rows.push(values);
    }
    if (!rows.length) continue;

    const sql = `
      INSERT INTO \`rally\`.\`Features\` (${columns.join(", ")})
      VALUES ${rows.map(() => placeholders).join(",\n")}
      ON DUPLICATE KEY UPDATE
        ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
    `;
    const flatValues = rows.flat();

    try {
      await connection.query(sql, flatValues);
      totalUpserted += rows.length;
      logger.info(
        `Upserted chunk of ${rows.length} Features (total so far: ${totalUpserted})`
      );
    } catch (bulkErr) {
      logger.error("Upsert into rally.Features failed for a chunk:", {
        error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
      });
      throw bulkErr;
    }
  }

  logger.info(`Upserted ${totalUpserted} Features into rally.Features`);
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
    const connection = await dbPool;
    const deletedFeatures: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Feature"
    );

    logger.info(
      `Found ${deletedFeatures.length} deleted Features since last sync.`
    );
    if (!deletedFeatures.length) {
      logger.debug("No deleted Features to remove.");
      return;
    }

    const oids = deletedFeatures.map((item) => item.ItemOID);
    logger.debug(`Deleted Feature OIDs: ${oids.join(", ")}`);

    // Use parameterized query for deletion
    const placeholders = oids.map(() => "?").join(", ");
    const deleteSql = `
      DELETE FROM \`rally\`.\`Features\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

    await connection.query(deleteSql, oids);
    logger.info(
      `Deleted ${deletedFeatures.length} Features from rally.Features`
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
