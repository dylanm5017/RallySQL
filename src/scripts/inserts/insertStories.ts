// src/scripts/inserts/getAndInsertStories.ts

import logger from "../logger";
import { fetchAllStories } from "../../apis/stories";
import { STROY_COLUMNS } from "../../schema/STORY_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Stories from Rally
export async function getStoriesFromRally(): Promise<any[]> {
  logger.info("Fetching Stories from Rally…");
  try {
    const stories = await fetchAllStories();
    logger.info(`Fetched ${stories.length} Stories from Rally.`);
    return stories;
  } catch (error) {
    logger.error("Error fetching Stories from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertStories(stories: any[]): Promise<void> {
  logger.info(
    `Starting bulk insert of ${stories.length} Stories into [rally].[Stories]`
  );

  const pool = await dbPool;

  // Ensure the Stories table exists
  try {
    logger.debug("Ensuring [rally].[Stories] and staging table exist");
    await ensureTableExists(pool, "rally", "Stories", STROY_COLUMNS);
    logger.info("[rally].[Stories] is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Stories:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // Build the TVP
  const tvp = new sql.Table("rally.Stories");
  for (const col of STROY_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[rally.Stories] TVP columns: ${STROY_COLUMNS.map((c) => c.name).join(
      ", "
    )}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const story of stories) {
    const values = STROY_COLUMNS.map((col) => col.getValue(story, now));
    tvp.rows.add(...values);
  }
  logger.debug(`[rally.Stories] Populated TVP with ${tvp.rows.length} rows.`);

  // Execute bulk insert
  try {
    await pool.request().bulk(tvp);
    logger.info(`Bulk‐loaded ${stories.length} Stories into [rally].[Stories]`);
  } catch (bulkErr) {
    logger.error("Bulk insert into [rally].[Stories] failed:", {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });
    throw bulkErr;
  }
}

export async function getAndInsertStories(): Promise<void> {
  await runPipeline<any>({
    fetchFn: getStoriesFromRally,
    insertFn: bulkInsertStories,
    itemName: "Stories",
  });
}
