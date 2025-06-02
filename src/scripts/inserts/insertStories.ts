// src/scripts/inserts/getAndInsertStories.ts

import logger from "../logger";
import { fetchAllStories } from "../../apis/stories";
import { STORY_COLUMNS } from "../../schema/STORY_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../runners/insertScriptRunner";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { bulkUpsertInChunks, chunkArray } from "../utils/dbUtils";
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

  if (!stories.length) {
    logger.info("No Stories to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<any>({
    connection,
    table: "`rally`.`Stories`",
    columns: STORY_COLUMNS.map((col) => col.name),
    getValues: (story) => STORY_COLUMNS.map((col) => col.getValue(story, now)),
    items: stories,
    chunkSize: 1000,
  });
}

export async function getAndInsertStories(): Promise<void> {
  await runPipeline<any>({
    fetchFn: getStoriesFromRally,
    insertFn: bulkInsertStories,
    itemName: "Stories",
  });
}
