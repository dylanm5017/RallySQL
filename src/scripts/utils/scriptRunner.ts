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
  console.log(`Fetching ${itemName} from Rally…`);

  // every 30s, log that we're still here
  const heartbeat = setInterval(
    () => console.log(`[${itemName}] still running…`),
    30_000
  );
  try {
    const items = await fetchFn();
    if (items.length === 0) {
      console.log(`No ${itemName} found; nothing to insert.`);
    }
    console.log(`${items.length} ${itemName} retrieved. Starting bulk insert…`);
    try {
      await insertFn(items);
      console.log(`Successfully inserted ${items.length} ${itemName}.`);
    } catch (err) {
      console.error("Bulk‐load failed:", err);
      process.exit(1);
    }
  } finally {
    clearInterval(heartbeat);
  }
}
