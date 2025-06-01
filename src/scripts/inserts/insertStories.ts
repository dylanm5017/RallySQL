import { fetchAllStories } from "../../apis/stories";
import { STROY_COLUMNS } from "../../schema/STORY_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Stories from Rally
export async function getStoriesFromRally(): Promise<any[]> {
  try {
    return await fetchAllStories();
  } catch (error) {
    console.error("Error fetching Stories from Rally:", error);
    return [];
  }
}

export async function bulkInsertStories(stories: any[]): Promise<void> {
  const pool = await dbPool;

  await ensureTableExists(pool, "rally", "Stories", STROY_COLUMNS);

  const tvp = new sql.Table("rally.Stories");

  for (const col of STROY_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }

  const now = new Date();
  for (const story of stories) {
    const values = STROY_COLUMNS.map((col) => col.getValue(story, now));
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(`Bulk‐loaded ${stories.length} stories into [rally].[Stories]`);
}

export async function getAndInsertStories(): Promise<void> {
  // Kick off the pipeline with our shared helper:
  await runPipeline<any>({
    fetchFn: getStoriesFromRally,
    insertFn: bulkInsertStories,
    itemName: "Stories",
  });
}
