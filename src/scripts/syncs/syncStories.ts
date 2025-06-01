// syncstories.ts

import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { fetchStoriesSinceLastSync, Story } from "../../apis/stories";
import { STROY_COLUMNS } from "../../schema/STORY_COLUMNS";

// Fetch stories from Rally since last sync
export async function getStoriesFromRally(): Promise<Story[]> {
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Story);
    if (!lastSyncTime) {
      return [];
    }
    return await fetchStoriesSinceLastSync(lastSyncTime);
  } catch (error) {
    console.error("Error fetching stories from Rally:", error);
    return [];
  }
}

// Upsert stories into [rally].[stories] using MERGE
export async function upsertStories(stories: Story[]): Promise<void> {
  const pool = await dbPool;
  await ensureTableExists(pool, "rally", "Stories", STROY_COLUMNS);

  const stagingFullName = "rally.Stories_Staging";
  const tvp = new sql.Table(stagingFullName);
  for (const col of STROY_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  const now = new Date();
  for (const story of stories) {
    const values = STROY_COLUMNS.map((col) => col.getValue(story, now));
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(
    `Bulk‐loaded ${stories.length} stories into [rally].[Stories_Staging]`
  );

  const bracket = (s: string) => `[${s}]`;
  const keyCols = ["rally_object_id"];
  const keySet = new Set(keyCols);

  const onClause = keyCols
    .map((k) => `Target.${bracket(k)} = Source.${bracket(k)}`)
    .join(" AND ");

  const nonKeyCols = STROY_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n      ");

  const allCols = STROY_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
        MERGE INTO [rally].[Stories] AS Target
        USING [rally].[Stories_Staging] AS Source
            ON ${onClause}
        WHEN MATCHED THEN
            UPDATE SET
                    ${updateClause}
        WHEN NOT MATCHED BY TARGET THEN
            INSERT (${insertColsBr})
            VALUES (${insertVals});
    `.trim();

  await pool.request().query(mergeSql);
  console.log(
    `Merged ${stories.length} stories from staging into [rally].[stories]`
  );

  await pool.request().query(`TRUNCATE TABLE [rally].[Stories_Staging];`);
  console.log(`Truncated [rally].[Stories_Staging]`);
}

// Delete stories that have been deleted in Rally
export async function upsertDeletedStories() {
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Story);
  if (!lastSyncTime) return;

  try {
    const pool = await dbPool;
    const deletedStories: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Hierarchical Requirement"
    );

    console.log(deletedStories);

    if (deletedStories.length > 0) {
      // log the deleted task OIDs for debugging
      console.log(
        `Found ${deletedStories.length} deleted stories since last sync:`,
        deletedStories.map((item) => item.ItemOID).join(", ")
      );
      const deleteOIDS = deletedStories.map((item) => item.ItemOID).join(", ");
      const deleteSql = `
             DELETE FROM [rally].[stories]
             WHERE rally_object_id IN (${deleteOIDS});
         `.trim();

      await pool.request().query(deleteSql);
      console.log(
        `Deleted ${deletedStories.length} stories from [rally].[stories]`
      );
    } else {
      console.log("No deleted stories found since last sync.");
    }
  } catch (error: any) {
    throw new Error(`Error upserting deleted stories: ${error.message}`);
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncStories(): Promise<void> {
  await runUpsertPipeline<Story>({
    fetchFn: getStoriesFromRally,
    upsertFn: upsertStories,
    deleteFn: upsertDeletedStories,
    itemName: SYNC_ARTIFACTS.Story,
  });
}

// Run if executed directly
if (require.main === module) {
  getAndSyncStories().catch((err) => {
    console.error("Sync Stories encountered an error:", err);
    process.exit(1);
  });
}
