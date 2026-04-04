import { fetchDeletedItems, type DeletedItem } from "../../../apis/deletedItems";
import logger from "../../../scripts/logger";
import { getLastSyncDate } from "../../../scripts/gets/getLastSyncDate";
import { runUpsertPipeline } from "../../../scripts/runners/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../../../scripts/main";
import { fetchStoriesSinceLastSyncRaw } from "../fetch";
import { mapRallyStories } from "../map";
import { adaptStoriesToMysqlRows } from "../mysql/adapter";
import { deleteStoriesByRallyObjectIds, writeStories } from "../mysql/writer";
import type { MappedStory } from "../types";

export async function getStoriesFromRally(): Promise<MappedStory[]> {
  logger.info("Fetching Stories from Rally since last sync...");

  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Story);
    if (!lastSyncTime) {
      logger.warn("No last sync date found for Stories; returning empty list.");
      return [];
    }

    logger.debug(`Last sync date for Stories: ${lastSyncTime.toISOString()}`);
    const rawStories = await fetchStoriesSinceLastSyncRaw(lastSyncTime);
    const stories = mapRallyStories(rawStories);

    logger.info(`Fetched ${stories.length} Stories from Rally.`);
    return stories;
  } catch (error) {
    logger.error("Error fetching Stories from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function upsertStories(stories: MappedStory[]): Promise<void> {
  const rows = adaptStoriesToMysqlRows(stories);
  await writeStories(rows);
}

export async function upsertDeletedStories(): Promise<void> {
  logger.info("Checking for deleted Stories since last sync...");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Story);

  if (!lastSyncTime) {
    logger.warn("No last sync time for Stories; skipping deletion step.");
    return;
  }

  try {
    const deletedStories: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Hierarchical Requirement"
    );

    logger.info(
      `Found ${deletedStories.length} deleted Stories since last sync.`
    );

    const rallyObjectIds = deletedStories.map((item) => item.ItemOID);
    if (rallyObjectIds.length === 0) {
      logger.debug("No deleted Stories to remove.");
      return;
    }

    logger.debug(`Deleted Story OIDs: ${rallyObjectIds.join(", ")}`);
    await deleteStoriesByRallyObjectIds(rallyObjectIds);
  } catch (err) {
    logger.error("Error upserting deleted Stories:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncStories(): Promise<void> {
  logger.info("Starting getAndSyncStories pipeline");
  await runUpsertPipeline<MappedStory>({
    fetchFn: getStoriesFromRally,
    upsertFn: upsertStories,
    deleteFn: upsertDeletedStories,
    itemName: SYNC_ARTIFACTS.Story,
  });
  logger.info("Completed getAndSyncStories pipeline");
}
