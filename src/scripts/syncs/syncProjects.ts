// src/scripts/syncs/syncProjects.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { fetchProjects, Project } from "../../apis/projects";
import { PROJECT_COLUMNS } from "../../schema/PROJECT_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";

// Fetch all projects from Rally (full refresh)
export async function getProjectsFromRally(): Promise<Project[]> {
  logger.info("Fetching Projects from Rally for upsert…");
  try {
    const projects = await fetchProjects();
    logger.info(`Fetched ${projects.length} Projects from Rally.`);
    return projects;
  } catch (error) {
    logger.error("Error fetching Projects from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// Upsert projects into [rally].[Projects] using MERGE
export async function upsertProjects(projects: Project[]): Promise<void> {
  logger.info(
    `Starting upsert of ${projects.length} Projects into [rally].[Projects]`
  );

  const pool = await dbPool;

  // Ensure the Projects and staging tables exist
  try {
    logger.debug("Ensuring [rally].[Projects] and staging table exist");
    await ensureTableExists(pool, "rally", "Projects", PROJECT_COLUMNS);
    logger.info("[rally].[Projects] is ready");
  } catch (err) {
    logger.error("Error ensuring Projects table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const stagingFullName = "rally.Projects_Staging";
  const tvp = new sql.Table(stagingFullName);

  // Add TVP columns
  for (const col of PROJECT_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[${stagingFullName}] TVP columns: ${PROJECT_COLUMNS.map(
      (c) => c.name
    ).join(", ")}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const project of projects) {
    const values = PROJECT_COLUMNS.map((col) => col.getValue(project, now));
    tvp.rows.add(...values);
  }
  logger.debug(
    `[${stagingFullName}] Populated TVP with ${tvp.rows.length} rows.`
  );

  // Bulk load into staging
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${projects.length} Projects into [rally].[Projects_Staging]`
    );
  } catch (bulkErr) {
    logger.error("Bulk load into Projects_Staging failed:", {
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

  const nonKeyCols = PROJECT_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n            ");

  const allCols = PROJECT_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
    MERGE INTO [rally].[Projects] AS Target
    USING [rally].[Projects_Staging] AS Source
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
      `Merged ${projects.length} Projects from staging into [rally].[Projects]`
    );
  } catch (mergeErr) {
    logger.error("Merge into Projects failed:", {
      error: mergeErr instanceof Error ? mergeErr.stack : mergeErr,
    });
    throw mergeErr;
  }

  // Truncate staging
  try {
    await pool.request().query(`TRUNCATE TABLE [rally].[Projects_Staging];`);
    logger.info(`Truncated [rally].[Projects_Staging]`);
  } catch (truncateErr) {
    logger.error("Truncating Projects_Staging failed:", {
      error: truncateErr instanceof Error ? truncateErr.stack : truncateErr,
    });
    throw truncateErr;
  }
}

// Delete projects that have been deleted in Rally
export async function upsertDeletedProjects(): Promise<void> {
  logger.info("Checking for deleted Projects since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Project);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Projects; skipping deletion step.");
    return;
  }

  try {
    const pool = await dbPool;
    const deletedProjects: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Project"
    );

    logger.info(
      `Found ${deletedProjects.length} deleted Projects since last sync.`
    );
    if (deletedProjects.length === 0) {
      logger.debug("No deleted Projects to remove.");
      return;
    }

    const oids = deletedProjects.map((item) => item.ItemOID);
    logger.debug(`Deleted Project OIDs: ${oids.join(", ")}`);

    // Build and execute DELETE statement
    const deleteSql = `
      DELETE FROM [rally].[Projects]
      WHERE rally_object_id IN (${oids.join(", ")});
    `.trim();

    await pool.request().query(deleteSql);
    logger.info(
      `Deleted ${deletedProjects.length} Projects from [rally].[Projects]`
    );
  } catch (err) {
    logger.error("Error upserting deleted Projects:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncProjects(): Promise<void> {
  logger.info("Starting getAndSyncProjects pipeline");
  await runUpsertPipeline<Project>({
    fetchFn: getProjectsFromRally,
    upsertFn: upsertProjects,
    deleteFn: upsertDeletedProjects,
    itemName: SYNC_ARTIFACTS.Project,
  });
  logger.info("Completed getAndSyncProjects pipeline");
}

// Run if executed directly
if (require.main === module) {
  getAndSyncProjects().catch((err) => {
    logger.error("Sync projects encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
