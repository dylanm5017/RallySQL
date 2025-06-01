// src/scripts/syncs/syncStories.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { fetchStoriesSinceLastSync, Story } from "../../apis/stories";
import { STROY_COLUMNS } from "../../schema/STORY_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";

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
    const stories = await fetchStoriesSinceLastSync(lastSyncTime);
    logger.info(`Fetched ${stories.length} Stories from Rally.`);
    return stories;
  } catch (error) {
    logger.error("Error fetching Stories from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// Upsert stories into [rally].[Stories] using MERGE
export async function upsertStories(stories: Story[]): Promise<void> {
  logger.info(
    `Starting upsert of ${stories.length} Stories into [rally].[Stories]`
  );

  const pool = await dbPool;

  // Ensure the Stories table exists
  try {
    logger.debug("Ensuring [rally].[Stories] and staging table exist");
    await ensureTableExists(pool, "rally", "Stories", STROY_COLUMNS);
    logger.info("[rally].[Stories] is ready");
  } catch (err) {
    logger.error("Error ensuring Stories table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const stagingFullName = "rally.Stories_Staging";
  const tvp = new sql.Table(stagingFullName);

  // Add TVP columns
  for (const col of STROY_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[${stagingFullName}] TVP columns: ${STROY_COLUMNS.map((c) => c.name).join(
      ", "
    )}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const story of stories) {
    const values = STROY_COLUMNS.map((col) => col.getValue(story, now));
    tvp.rows.add(...values);
  }
  logger.debug(
    `[${stagingFullName}] Populated TVP with ${tvp.rows.length} rows.`
  );

  // Bulk load into staging
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${stories.length} Stories into [rally].[Stories_Staging]`
    );
  } catch (bulkErr) {
    logger.error("Bulk load into Stories_Staging failed:", {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });
    throw bulkErr;
  }

  // Build MERGE statement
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
    .join(",\n            ");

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

  // Execute MERGE
  try {
    await pool.request().query(mergeSql);
    logger.info(
      `Merged ${stories.length} Stories from staging into [rally].[Stories]`
    );
  } catch (mergeErr) {
    logger.error("Merge into Stories failed:", {
      error: mergeErr instanceof Error ? mergeErr.stack : mergeErr,
    });
    throw mergeErr;
  }

  // Truncate staging
  try {
    await pool.request().query(`TRUNCATE TABLE [rally].[Stories_Staging];`);
    logger.info(`Truncated [rally].[Stories_Staging]`);
  } catch (truncateErr) {
    logger.error("Truncating Stories_Staging failed:", {
      error: truncateErr instanceof Error ? truncateErr.stack : truncateErr,
    });
    throw truncateErr;
  }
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
    const pool = await dbPool;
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

    // Build and execute DELETE statement
    const deleteSql = `
      DELETE FROM [rally].[Stories]
      WHERE rally_object_id IN (${oids.join(", ")});
    `.trim();

    await pool.request().query(deleteSql);
    logger.info(
      `Deleted ${deletedStories.length} Stories from [rally].[Stories]`
    );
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
