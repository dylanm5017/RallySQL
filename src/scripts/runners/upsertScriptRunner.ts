import logger from "../logger";
import { updateLastSyncDate } from "../update/updateLastSyncDate";
import { withErrorLogging } from "../utils/loggingUtils";


export type UpsertPipelineConfig<T> = {
  fetchFn: () => Promise<T[]>; // e.g. getTasksFromRally
  upsertFn: (items: T[]) => Promise<void>; // e.g. upsertTasks
  deleteFn?: () => Promise<void>; // Optional: e.g. deleteOldTasks
  itemName: string; // e.g. "Tasks"
};

/**
 * Runs a standard fetch → upsert pipeline with logging, heartbeat, and exit handling.
 */
export async function runUpsertPipeline<T>({
  fetchFn,
  upsertFn,
  deleteFn,
  itemName,
}: UpsertPipelineConfig<T>): Promise<void> {
  logger.info(`Starting upsert pipeline for ${itemName}…`);

  const heartbeat = setInterval(() => {
    logger.debug(`[${itemName}] still running…`);
  }, 30_000);

  try {
    // 1. Fetch
    logger.info(`[${itemName}] Fetching items from Rally…`);
    const items = await withErrorLogging(
      () => fetchFn(),
      `${itemName}:fetchFn`
    );
    if (!items) {
      process.exit(1);
      return;
    }
    logger.info(`[${itemName}] Retrieved ${items.length} items.`);

    // 2. Upsert (if there are items)
    if (items.length === 0) {
      logger.info(`[${itemName}] No items found; nothing to upsert.`);
    } else {
      logger.info(`[${itemName}] Starting upsert of ${items.length} items…`);
      const upserted = await withErrorLogging(
        () => upsertFn(items),
        `${itemName}:upsertFn`
      );
      if (upserted === null) {
        process.exit(1);
        return;
      }
      logger.info(`[${itemName}] Successfully upserted ${items.length} items.`);
    }

    // 3. Delete (optional)
    if (deleteFn) {
      logger.info(`[${itemName}] Deleting old entries…`);
      const deleted = await withErrorLogging(
        () => deleteFn(),
        `${itemName}:deleteFn`
      );
      if (deleted === null) {
        process.exit(1);
        return;
      }
      logger.info(`[${itemName}] Successfully deleted old entries.`);
    }
  } finally {
    try {
      logger.info(`[${itemName}] Updating last sync date…`);
      await updateLastSyncDate(itemName, new Date());
      logger.info(`[${itemName}] Last sync date updated.`);
    } catch (updateErr) {
      logger.error(`[${itemName}] Failed to update last sync date:`, {
        error: updateErr instanceof Error ? updateErr.stack : updateErr,
      });
    }
    clearInterval(heartbeat);
    logger.debug(`[${itemName}] Heartbeat cleared. Pipeline ending.`);
  }
}
