import logger from "../../../scripts/logger";
import { runPipeline } from "../../../scripts/runners/insertScriptRunner";
import { fetchAllStoriesRaw } from "../fetch";
import { mapRallyStories } from "../map";
import { adaptStoriesToMysqlRows } from "../mysql/adapter";
import { writeStories } from "../mysql/writer";
import type { MappedStory } from "../types";

export async function getStoriesFromRally(): Promise<MappedStory[]> {
  logger.info("Fetching Stories from Rally...");

  try {
    const rawStories = await fetchAllStoriesRaw();
    const stories = mapRallyStories(rawStories);
    logger.info(`Fetched ${stories.length} Stories from Rally.`);
    return stories;
  } catch (error) {
    logger.error("Error fetching Stories from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertStories(stories: MappedStory[]): Promise<void> {
  const rows = adaptStoriesToMysqlRows(stories);
  await writeStories(rows);
}

export async function getAndInsertStories(): Promise<void> {
  await runPipeline<MappedStory>({
    fetchFn: getStoriesFromRally,
    insertFn: bulkInsertStories,
    itemName: "Stories",
  });
}
