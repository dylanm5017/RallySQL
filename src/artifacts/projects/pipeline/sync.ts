import { fetchDeletedItems, type DeletedItem } from "../../../apis/deletedItems";
import logger from "../../../scripts/logger";
import { getLastSyncDate } from "../../../scripts/gets/getLastSyncDate";
import { SYNC_ARTIFACTS } from "../../../scripts/main";
import { runUpsertPipeline } from "../../../scripts/runners/upsertScriptRunner";
import { fetchAllProjectsRaw } from "../fetch";
import { mapRallyProjects } from "../map";
import { adaptProjectsToMysqlRows } from "../mysql/adapter";
import { deleteProjectsByRallyObjectIds, writeProjects } from "../mysql/writer";
import type { MappedProject } from "../types";

export async function getProjectsFromRally(): Promise<MappedProject[]> {
  logger.info("Fetching Projects from Rally for upsert...");

  try {
    const rawProjects = await fetchAllProjectsRaw();
    const projects = mapRallyProjects(rawProjects);
    logger.info(`Fetched ${projects.length} Projects from Rally.`);
    return projects;
  } catch (error) {
    logger.error("Error fetching Projects from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function upsertProjects(projects: MappedProject[]): Promise<void> {
  const rows = adaptProjectsToMysqlRows(projects);
  await writeProjects(rows);
}

export async function upsertDeletedProjects(): Promise<void> {
  logger.info("Checking for deleted Projects since last sync...");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Project);

  if (!lastSyncTime) {
    logger.warn("No last sync time for Projects; skipping deletion step.");
    return;
  }

  try {
    const deletedProjects: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Project"
    );

    logger.info(
      `Found ${deletedProjects.length} deleted Projects since last sync.`
    );

    const rallyObjectIds = deletedProjects.map((item) => item.ItemOID);
    if (!rallyObjectIds.length) {
      logger.debug("No deleted Projects to remove.");
      return;
    }

    logger.debug(`Deleted Project OIDs: ${rallyObjectIds.join(", ")}`);
    await deleteProjectsByRallyObjectIds(rallyObjectIds);
  } catch (err) {
    logger.error("Error upserting deleted Projects:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncProjects(): Promise<void> {
  logger.info("Starting getAndSyncProjects pipeline");
  await runUpsertPipeline<MappedProject>({
    fetchFn: getProjectsFromRally,
    upsertFn: upsertProjects,
    deleteFn: upsertDeletedProjects,
    itemName: SYNC_ARTIFACTS.Project,
  });
  logger.info("Completed getAndSyncProjects pipeline");
}
