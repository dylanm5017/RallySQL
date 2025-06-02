// src/scripts/syncs/syncProjects.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { runUpsertPipeline } from "../runners/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { fetchProjects, Project } from "../../apis/projects";
import { PROJECT_COLUMNS } from "../../schema/PROJECT_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { bulkUpsertInChunks, chunkArray } from "../utils/dbUtils";
import { fetchWithRetry } from "../../apis/fetchUtils";

// Fetch all projects from Rally (full refresh)
export async function getProjectsFromRally(): Promise<Project[]> {
  logger.info("Fetching Projects from Rally for upsert…");
  try {
    const projects = await fetchWithRetry(() => fetchProjects());
    logger.info(`Fetched ${projects.length} Projects from Rally.`);
    return projects;
  } catch (error) {
    logger.error("Error fetching Projects from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

const CHUNK_SIZE = 1000;

// Upsert projects into rally.Projects using chunked ON DUPLICATE KEY UPDATE
export async function upsertProjects(projects: Project[]): Promise<void> {
  logger.info(
    `Starting upsert of ${projects.length} Projects into rally.Projects`
  );

  const connection = await dbPool;

  // Ensure the Projects table exists
  try {
    logger.debug("Ensuring rally.Projects and staging table exist");
    await ensureTableExists(connection, "rally", "Projects", PROJECT_COLUMNS);
    logger.info("rally.Projects is ready");
  } catch (err) {
    logger.error("Error ensuring Projects table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!projects.length) {
    logger.info("No Projects to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<Project>({
    connection,
    table: "`rally`.`Projects`",
    columns: PROJECT_COLUMNS.map((col) => col.name),
    getValues: (project) =>
      PROJECT_COLUMNS.map((col) => col.getValue(project, now)),
    items: projects,
  });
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
    const connection = await dbPool;
    const deletedProjects: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Project"
    );

    logger.info(
      `Found ${deletedProjects.length} deleted Projects since last sync.`
    );
    if (!deletedProjects.length) {
      logger.debug("No deleted Projects to remove.");
      return;
    }

    const oids = deletedProjects.map((item) => item.ItemOID);
    logger.debug(`Deleted Project OIDs: ${oids.join(", ")}`);

    // Use parameterized query for deletion
    const placeholders = oids.map(() => "?").join(", ");
    const deleteSql = `
      DELETE FROM \`rally\`.\`Projects\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

    await connection.query(deleteSql, oids);
    logger.info(
      `Deleted ${deletedProjects.length} Projects from rally.Projects`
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
