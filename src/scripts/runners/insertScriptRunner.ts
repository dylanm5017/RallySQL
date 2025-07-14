// PipelineRunner.ts

import logger from "../logger";
import { withErrorLogging } from "../utils/loggingUtils";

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

  const heartbeat = setInterval(() => {
    logger.debug(`[${itemName}] still running…`);
  }, 30_000);

  try {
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
    if (items.length === 0) {
      logger.info(`[${itemName}] No items found; nothing to insert.`);
      return;
    }

    logger.info(`[${itemName}] Starting bulk insert of ${items.length} items…`);
    const inserted = await withErrorLogging(
      () => insertFn(items),
      `${itemName}:insertFn`
    );
    if (inserted === null) {
      process.exit(1);
      return;
    }
    logger.info(`[${itemName}] Successfully inserted ${items.length} items.`);
  } finally {
    clearInterval(heartbeat);
    logger.debug(`[${itemName}] Heartbeat cleared. Pipeline ending.`);
  }
}