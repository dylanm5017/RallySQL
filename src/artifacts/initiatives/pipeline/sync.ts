import { fetchDeletedItems, type DeletedItem } from "../../../apis/deletedItems";
import logger from "../../../scripts/logger";
import { getLastSyncDate } from "../../../scripts/gets/getLastSyncDate";
import { SYNC_ARTIFACTS } from "../../../scripts/main";
import { runUpsertPipeline } from "../../../scripts/runners/upsertScriptRunner";
import { fetchInitiativesSinceLastSyncRaw } from "../fetch";
import { mapRallyInitiatives } from "../map";
import { adaptInitiativesToMysqlRows } from "../mysql/adapter";
import {
  deleteInitiativesByRallyObjectIds,
  writeInitiatives,
} from "../mysql/writer";
import type { MappedInitiative } from "../types";

export async function getInitiativesFromRally(): Promise<MappedInitiative[]> {
  logger.info("Fetching Initiatives from Rally since last sync...");

  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Initiative);
    if (!lastSyncTime) {
      logger.warn("No last sync date found for Initiatives; returning empty list.");
      return [];
    }

    logger.debug(
      `Last sync date for Initiatives: ${lastSyncTime.toISOString()}`
    );
    const rawInitiatives = await fetchInitiativesSinceLastSyncRaw(lastSyncTime);
    const initiatives = mapRallyInitiatives(rawInitiatives);
    logger.info(`Fetched ${initiatives.length} Initiatives from Rally.`);
    return initiatives;
  } catch (error) {
    logger.error("Error fetching Initiatives from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function upsertInitiatives(
  initiatives: MappedInitiative[]
): Promise<void> {
  const rows = adaptInitiativesToMysqlRows(initiatives);
  await writeInitiatives(rows);
}

export async function upsertDeletedInitiatives(): Promise<void> {
  logger.info("Checking for deleted Initiatives since last sync...");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Initiative);

  if (!lastSyncTime) {
    logger.warn("No last sync time for Initiatives; skipping deletion step.");
    return;
  }

  try {
    const deletedInitiatives: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Portfolio Item"
    );

    logger.info(
      `Found ${deletedInitiatives.length} deleted Initiatives since last sync.`
    );

    const rallyObjectIds = deletedInitiatives.map((item) => item.ItemOID);
    if (!rallyObjectIds.length) {
      logger.debug("No deleted Initiatives to remove.");
      return;
    }

    logger.debug(`Deleted Initiative OIDs: ${rallyObjectIds.join(", ")}`);
    await deleteInitiativesByRallyObjectIds(rallyObjectIds);
  } catch (err) {
    logger.error("Error upserting deleted Initiatives:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncInitiatives(): Promise<void> {
  logger.info("Starting getAndSyncInitiatives pipeline");
  await runUpsertPipeline<MappedInitiative>({
    fetchFn: getInitiativesFromRally,
    upsertFn: upsertInitiatives,
    deleteFn: upsertDeletedInitiatives,
    itemName: SYNC_ARTIFACTS.Initiative,
  });
  logger.info("Completed getAndSyncInitiatives pipeline");
}
