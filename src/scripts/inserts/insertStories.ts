// src/scripts/inserts/getAndInsertStories.ts

import logger from "../logger";
import { fetchAllStories } from "../../apis/stories";
import { STORY_COLUMNS } from "../../schema/STORY_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";
import { chunkArray } from "../utils/chunkArray";
import { fetchWithRetry } from "../../apis/fetchUtils";

// Retrieve the Stories from Rally
export async function getStoriesFromRally(): Promise<any[]> {
  logger.info("Fetching Stories from Rally…");
  try {
    const stories = await fetchWithRetry(() => fetchAllStories());
    logger.info(`Fetched ${stories.length} Stories from Rally.`);
    return stories;
  } catch (error) {
    logger.error("Error fetching Stories from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// CHUNK SIZE: Tweak if you have very wide rows or DB errors, 1000 is typical
const CHUNK_SIZE = 1000;

export async function bulkInsertStories(stories: any[]): Promise<void> {
  logger.info(
    `Starting bulk insert of ${stories.length} Stories into rally.Stories`
  );

  const connection = await dbPool;

  // Ensure the Stories table exists
  try {
    logger.debug("Ensuring rally.Stories and staging table exist");
    await ensureTableExists(connection, "rally", "Stories", STORY_COLUMNS);
    logger.info("rally.Stories is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Stories:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const now = new Date();
  const columns = STORY_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const storyChunks = chunkArray(stories, CHUNK_SIZE);

  let totalInserted = 0;

  for (const chunk of storyChunks) {
    const rows: any[][] = [];
    for (const story of chunk) {
      const values = STORY_COLUMNS.map((col) => col.getValue(story, now));
      rows.push(values);
    }
    if (rows.length === 0) continue;

    const sql = `
      INSERT INTO \`rally\`.\`Stories\` (${columns.join(", ")})
      VALUES ${rows.map(() => placeholders).join(",\n")}
      ON DUPLICATE KEY UPDATE
        ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
    `;
    const flatValues = rows.flat();

    try {
      await connection.query(sql, flatValues);
      totalInserted += rows.length;
      logger.info(
        `Inserted chunk of ${rows.length} Stories (total so far: ${totalInserted})`
      );
    } catch (bulkErr) {
      logger.error("Bulk insert into rally.Stories failed for a chunk:", {
        error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
      });
      throw bulkErr;
    }
  }

  logger.info(`Bulk‐loaded ${totalInserted} Stories into rally.Stories`);
}

export async function getAndInsertStories(): Promise<void> {
  await runPipeline<any>({
    fetchFn: getStoriesFromRally,
    insertFn: bulkInsertStories,
    itemName: "Stories",
  });
}
