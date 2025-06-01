// UpsertScriptRunner.ts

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
  console.log(`Fetching ${itemName} from Rally…`);

  // every 30s, log that we're still here
  const heartbeat = setInterval(
    () => console.log(`[${itemName}] still running…`),
    30_000
  );

  try {
    const items = await fetchFn();
    if (items.length === 0) {
      console.log(`No ${itemName} found; nothing to upsert.`);
    } else {
      console.log(`${items.length} ${itemName} retrieved. Starting upsert…`);
      try {
        await upsertFn(items);
        console.log(`Successfully upserted ${items.length} ${itemName}.`);

        // Update the last sync time in the database for this item type
        await updateLastSyncDate(itemName, new Date());
      } catch (err) {
        console.error("Upsert failed:", err);
        process.exit(1);
      }
    }
    if (deleteFn) {
      console.log(`Deleting old ${itemName} entries…`);
      try {
        await deleteFn();
        console.log(`Successfully deleted old ${itemName} entries.`);
      } catch (err) {
        console.error("Deletion failed:", err);
        process.exit(1);
      }
      // Update the last sync time in the database for this item type
      await updateLastSyncDate(itemName, new Date());
    }
  } finally {
    clearInterval(heartbeat);
  }
}
