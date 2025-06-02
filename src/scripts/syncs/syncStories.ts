// src/scripts/syncs/syncStories.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { fetchStoriesSinceLastSync, Story } from "../../apis/stories";
import { STORY_COLUMNS } from "../../schema/STORY_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { chunkArray } from "../utils/chunkArray";
import { fetchWithRetry } from "../../apis/fetchUtils";

// Fetch stories from Rally since last sync
export async function getStoriesFromRally(): Promise<Story[]> {
  logger.info("Fetching Stories from Rally since last sync…");
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Story);
    if (!lastSyncTime) {
      logger.warn("No last sync date found for Stories; returning empty list.");
      return [];
    }
    logger.debug(`Last sync date for Stories: ${lastSyncTime.toISOString()}`);
    const stories = await fetchWithRetry(() =>
      fetchStoriesSinceLastSync(lastSyncTime)
    );
    logger.info(`Fetched ${stories.length} Stories from Rally.`);
    return stories;
  } catch (error) {
    logger.error("Error fetching Stories from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

const CHUNK_SIZE = 1000;

// Upsert stories into rally.Stories using chunked ON DUPLICATE KEY UPDATE
export async function upsertStories(stories: Story[]): Promise<void> {
  logger.info(
    `Starting upsert of ${stories.length} Stories into rally.Stories`
  );

  const connection = await dbPool;

  // Ensure the Stories table exists
  try {
    logger.debug("Ensuring rally.Stories and staging table exist");
    await ensureTableExists(connection, "rally", "Stories", STORY_COLUMNS);
    logger.info("rally.Stories is ready");
  } catch (err) {
    logger.error("Error ensuring Stories table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const now = new Date();
  const columns = STORY_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const chunks = chunkArray(stories, CHUNK_SIZE);

  let totalUpserted = 0;

  for (const chunk of chunks) {
    const rows: any[][] = [];
    for (const story of chunk) {
      const values = STORY_COLUMNS.map((col) => col.getValue(story, now));
      rows.push(values);
    }
    if (!rows.length) continue;

    const sql = `
      INSERT INTO \`rally\`.\`Stories\` (${columns.join(", ")})
      VALUES ${rows.map(() => placeholders).join(",\n")}
      ON DUPLICATE KEY UPDATE
        ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
    `;
    const flatValues = rows.flat();

    try {
      await connection.query(sql, flatValues);
      totalUpserted += rows.length;
      logger.info(
        `Upserted chunk of ${rows.length} Stories (total so far: ${totalUpserted})`
      );
    } catch (bulkErr) {
      logger.error("Upsert into rally.Stories failed for a chunk:", {
        error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
      });
      throw bulkErr;
    }
  }

  logger.info(`Upserted ${totalUpserted} Stories into rally.Stories`);
}

// Delete stories that have been deleted in Rally
export async function upsertDeletedStories(): Promise<void> {
  logger.info("Checking for deleted Stories since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Story);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Stories; skipping deletion step.");
    return;
  }

  try {
    const connection = await dbPool;
    const deletedStories: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Hierarchical Requirement"
    );

    logger.info(
      `Found ${deletedStories.length} deleted Stories since last sync.`
    );
    if (deletedStories.length === 0) {
      logger.debug("No deleted Stories to remove.");
      return;
    }

    const oids = deletedStories.map((item) => item.ItemOID);
    logger.debug(`Deleted Story OIDs: ${oids.join(", ")}`);

    // Use parameterized query for deletion
    const placeholders = oids.map(() => "?").join(", ");
    const deleteSql = `
      DELETE FROM \`rally\`.\`Stories\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

    await connection.query(deleteSql, oids);
    logger.info(`Deleted ${deletedStories.length} Stories from rally.Stories`);
  } catch (err) {
    logger.error("Error upserting deleted Stories:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncStories(): Promise<void> {
  logger.info("Starting getAndSyncStories pipeline");
  await runUpsertPipeline<Story>({
    fetchFn: getStoriesFromRally,
    upsertFn: upsertStories,
    deleteFn: upsertDeletedStories,
    itemName: SYNC_ARTIFACTS.Story,
  });
  logger.info("Completed getAndSyncStories pipeline");
}

// Run if executed directly
if (require.main === module) {
  getAndSyncStories().catch((err) => {
    logger.error("Sync Stories encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
