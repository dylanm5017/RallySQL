// PipelineRunner.ts

import logger from "../logger";

export type PipelineConfig<T> = {
  fetchFn: () => Promise<T[]>;
  insertFn: (items: T[]) => Promise<void>;
  itemName: string; // e.g. "Companies"
};

/**
 * Runs a standard fetch → insert pipeline with logging and exit handling.
 */
export async function runPipeline<T>({
  fetchFn,
  insertFn,
  itemName,
}: PipelineConfig<T>): Promise<void> {
  logger.info(`Starting pipeline for ${itemName}`);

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
      return;
    }

    if (items.length === 0) {
      logger.info(`[${itemName}] No items found; nothing to insert.`);
      return;
    }

    logger.info(`[${itemName}] Starting bulk insert of ${items.length} items…`);
    try {
      await insertFn(items);
      logger.info(`[${itemName}] Successfully inserted ${items.length} items.`);
    } catch (insertErr) {
      logger.error(`[${itemName}] Bulk-insert failed:`, {
        error: insertErr instanceof Error ? insertErr.stack : insertErr,
      });
      process.exit(1);
      return;
    }
  } finally {
    clearInterval(heartbeat);
    logger.debug(`[${itemName}] Heartbeat cleared. Pipeline ending.`);
  }
}
