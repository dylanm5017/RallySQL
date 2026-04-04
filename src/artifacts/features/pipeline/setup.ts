import logger from "../../../scripts/logger";
import { runPipeline } from "../../../scripts/runners/insertScriptRunner";
import { fetchAllFeaturesRaw } from "../fetch";
import { mapRallyFeatures } from "../map";
import { adaptFeaturesToMysqlRows } from "../mysql/adapter";
import { writeFeatures } from "../mysql/writer";
import type { MappedFeature } from "../types";

export async function getFeaturesFromRally(): Promise<MappedFeature[]> {
  logger.info("Fetching Features from Rally...");

  try {
    const rawFeatures = await fetchAllFeaturesRaw();
    const features = mapRallyFeatures(rawFeatures);
    logger.info(`Fetched ${features.length} Features from Rally.`);
    return features;
  } catch (error) {
    logger.error("Error fetching Features from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertFeatures(
  features: MappedFeature[]
): Promise<void> {
  const rows = adaptFeaturesToMysqlRows(features);
  await writeFeatures(rows);
}

export async function getAndInsertFeatures(): Promise<void> {
  await runPipeline<MappedFeature>({
    fetchFn: getFeaturesFromRally,
    insertFn: bulkInsertFeatures,
    itemName: "Features",
  });
}
