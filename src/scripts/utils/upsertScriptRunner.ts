// UpsertScriptRunner.ts

import logger from "../logger";
import { updateLastSyncDate } from "../update/updateLastSyncDate";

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

  // every 30s, log that we're still here
  const heartbeat = setInterval(() => {
    logger.debug(`[${itemName}] still running…`);
  }, 30_000);

  try {
    logger.info(`[${itemName}] Fetching items from Rally…`);
    let items: T[];
    try {
      items = await fetchFn();
      logger.info(`[${itemName}] Retrieved ${items.length} items.`);
    } catch (fetchErr) {
      logger.error(`[${itemName}] Fetch failed:`, {
        error: fetchErr instanceof Error ? fetchErr.stack : fetchErr,
      });
      process.exit(1);
      return; // unreachable, but satisfies type
    }

    if (items.length === 0) {
      logger.info(`[${itemName}] No items found; nothing to upsert.`);
    } else {
      logger.info(`[${itemName}] Starting upsert of ${items.length} items…`);
      try {
        await upsertFn(items);
        logger.info(
          `[${itemName}] Successfully upserted ${items.length} items.`
        );
      } catch (upsertErr) {
        logger.error(`[${itemName}] Upsert failed:`, {
          error: upsertErr instanceof Error ? upsertErr.stack : upsertErr,
        });
        process.exit(1);
        return;
      }
    }

    if (deleteFn) {
      logger.info(`[${itemName}] Deleting old entries…`);
      try {
        await deleteFn();
        logger.info(`[${itemName}] Successfully deleted old entries.`);
      } catch (deleteErr) {
        logger.error(`[${itemName}] Deletion failed:`, {
          error: deleteErr instanceof Error ? deleteErr.stack : deleteErr,
        });
        process.exit(1);
        return;
      }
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
