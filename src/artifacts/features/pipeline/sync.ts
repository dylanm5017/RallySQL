import { fetchDeletedItems, type DeletedItem } from "../../../apis/deletedItems";
import logger from "../../../scripts/logger";
import { getLastSyncDate } from "../../../scripts/gets/getLastSyncDate";
import { SYNC_ARTIFACTS } from "../../../scripts/main";
import { runUpsertPipeline } from "../../../scripts/runners/upsertScriptRunner";
import { fetchFeaturesSinceLastSyncRaw } from "../fetch";
import { mapRallyFeatures } from "../map";
import { adaptFeaturesToMysqlRows } from "../mysql/adapter";
import {
  deleteFeaturesByRallyObjectIds,
  writeFeatures,
} from "../mysql/writer";
import type { MappedFeature } from "../types";

export async function getFeaturesFromRally(): Promise<MappedFeature[]> {
  logger.info("Fetching Features from Rally since last sync...");

  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Feature);
    if (!lastSyncTime) {
      logger.warn("No last sync date found for Features; returning empty list.");
      return [];
    }

    logger.debug(`Last sync date for Features: ${lastSyncTime.toISOString()}`);
    const rawFeatures = await fetchFeaturesSinceLastSyncRaw(lastSyncTime);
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

export async function upsertFeatures(features: MappedFeature[]): Promise<void> {
  const rows = adaptFeaturesToMysqlRows(features);
  await writeFeatures(rows);
}

export async function upsertDeletedFeatures(): Promise<void> {
  logger.info("Checking for deleted Features since last sync...");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Feature);

  if (!lastSyncTime) {
    logger.warn("No last sync time for Features; skipping deletion step.");
    return;
  }

  try {
    const deletedFeatures: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Feature"
    );

    logger.info(
      `Found ${deletedFeatures.length} deleted Features since last sync.`
    );

    const rallyObjectIds = deletedFeatures.map((item) => item.ItemOID);
    if (!rallyObjectIds.length) {
      logger.debug("No deleted Features to remove.");
      return;
    }

    logger.debug(`Deleted Feature OIDs: ${rallyObjectIds.join(", ")}`);
    await deleteFeaturesByRallyObjectIds(rallyObjectIds);
  } catch (err) {
    logger.error("Error upserting deleted Features:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncFeatures(): Promise<void> {
  logger.info("Starting getAndSyncFeatures pipeline");
  await runUpsertPipeline<MappedFeature>({
    fetchFn: getFeaturesFromRally,
    upsertFn: upsertFeatures,
    deleteFn: upsertDeletedFeatures,
    itemName: SYNC_ARTIFACTS.Feature,
  });
  logger.info("Completed getAndSyncFeatures pipeline");
}
