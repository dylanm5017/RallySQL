import logger from "../logger";
import { fetchAllFeatures, Feature } from "../../apis/features";
import { FEATURE_COLUMNS } from "../../schema/FEATURE_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../runners/insertScriptRunner";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { bulkUpsertInChunks, chunkArray } from "../utils/dbUtils";
import { fetchWithRetry } from "../../apis/fetchUtils";

// Retrieve the Features from Rally
export async function getFeaturesFromRally(): Promise<Feature[]> {
  logger.info("Fetching Features from Rally…");
  try {
    const features = await fetchWithRetry(() => fetchAllFeatures());
    logger.info(`Fetched ${features.length} Features from Rally.`);
    return features;
  } catch (error) {
    logger.error("Error fetching Features from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// CHUNK SIZE: tweak as appropriate (1000 is good for MySQL in most cases)
const CHUNK_SIZE = 1000;

export async function bulkInsertFeatures(features: Feature[]): Promise<void> {
  logger.info(
    `Starting bulk insert of ${features.length} Features into rally.Features`
  );

  const connection = await dbPool;

  // Ensure the Features table exists
  try {
    logger.debug("Ensuring rally.Features and staging table exist");
    await ensureTableExists(connection, "rally", "Features", FEATURE_COLUMNS);
    logger.info("rally.Features is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Features:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!features.length) {
    logger.info("No Features to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<Feature>({
    connection,
    table: "`rally`.`Features`",
    columns: FEATURE_COLUMNS.map((col) => col.name),
    getValues: (feature) =>
      FEATURE_COLUMNS.map((col) => col.getValue(feature, now)),
    items: features,
    chunkSize: 1000,
  });
}

export async function getAndInsertFeatures(): Promise<void> {
  await runPipeline<Feature>({
    fetchFn: getFeaturesFromRally,
    insertFn: bulkInsertFeatures,
    itemName: "Features",
  });
}
