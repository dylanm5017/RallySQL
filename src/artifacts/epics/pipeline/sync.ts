import { fetchDeletedItems, type DeletedItem } from "../../../apis/deletedItems";
import logger from "../../../scripts/logger";
import { getLastSyncDate } from "../../../scripts/gets/getLastSyncDate";
import { SYNC_ARTIFACTS } from "../../../scripts/main";
import { runUpsertPipeline } from "../../../scripts/runners/upsertScriptRunner";
import { fetchEpicsSinceLastSyncRaw } from "../fetch";
import { mapRallyEpics } from "../map";
import { adaptEpicsToMysqlRows } from "../mysql/adapter";
import { deleteEpicsByRallyObjectIds, writeEpics } from "../mysql/writer";
import type { MappedEpic } from "../types";

export async function getEpicsFromRally(): Promise<MappedEpic[]> {
  logger.info("Fetching Epics from Rally since last sync...");

  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Epic);
    if (!lastSyncTime) {
      logger.warn("No last sync date found for Epics; returning empty list.");
      return [];
    }

    logger.debug(`Last sync date for Epics: ${lastSyncTime.toISOString()}`);
    const rawEpics = await fetchEpicsSinceLastSyncRaw(lastSyncTime);
    const epics = mapRallyEpics(rawEpics);
    logger.info(`Fetched ${epics.length} Epics from Rally.`);
    return epics;
  } catch (error) {
    logger.error("Error fetching Epics from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function upsertEpics(epics: MappedEpic[]): Promise<void> {
  const rows = adaptEpicsToMysqlRows(epics);
  await writeEpics(rows);
}

export async function upsertDeletedEpics(): Promise<void> {
  logger.info("Checking for deleted Epics since last sync...");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Epic);

  if (!lastSyncTime) {
    logger.warn("No last sync time for Epics; skipping deletion step.");
    return;
  }

  try {
    const deletedEpics: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Portfolio Item"
    );

    logger.info(`Found ${deletedEpics.length} deleted Epics since last sync.`);

    const rallyObjectIds = deletedEpics.map((item) => item.ItemOID);
    if (!rallyObjectIds.length) {
      logger.debug("No deleted Epics to remove.");
      return;
    }

    logger.debug(`Deleted Epic OIDs: ${rallyObjectIds.join(", ")}`);
    await deleteEpicsByRallyObjectIds(rallyObjectIds);
  } catch (err) {
    logger.error("Error upserting deleted Epics:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncEpics(): Promise<void> {
  logger.info("Starting getAndSyncEpics pipeline");
  await runUpsertPipeline<MappedEpic>({
    fetchFn: getEpicsFromRally,
    upsertFn: upsertEpics,
    deleteFn: upsertDeletedEpics,
    itemName: SYNC_ARTIFACTS.Epic,
  });
  logger.info("Completed getAndSyncEpics pipeline");
}
