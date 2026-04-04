import { fetchDeletedItems, type DeletedItem } from "../../../apis/deletedItems";
import logger from "../../../scripts/logger";
import { getLastSyncDate } from "../../../scripts/gets/getLastSyncDate";
import { SYNC_ARTIFACTS } from "../../../scripts/main";
import { runUpsertPipeline } from "../../../scripts/runners/upsertScriptRunner";
import { fetchAllWorkspacesRaw } from "../fetch";
import { mapRallyWorkspaces } from "../map";
import { adaptWorkspacesToMysqlRows } from "../mysql/adapter";
import {
  deleteWorkspacesByRallyObjectIds,
  writeWorkspaces,
} from "../mysql/writer";
import type { MappedWorkspace } from "../types";

export async function getWorkspacesFromRally(): Promise<MappedWorkspace[]> {
  logger.info("Fetching Workspaces from Rally for upsert...");

  try {
    const rawWorkspaces = await fetchAllWorkspacesRaw();
    const workspaces = mapRallyWorkspaces(rawWorkspaces);
    logger.info(`Fetched ${workspaces.length} Workspaces from Rally.`);
    return workspaces;
  } catch (error) {
    logger.error("Error fetching Workspaces from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function upsertWorkspaces(
  workspaces: MappedWorkspace[]
): Promise<void> {
  const rows = adaptWorkspacesToMysqlRows(workspaces);
  await writeWorkspaces(rows);
}

export async function upsertDeletedWorkspaces(): Promise<void> {
  logger.info("Checking for deleted Workspaces since last sync...");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Workspace);

  if (!lastSyncTime) {
    logger.warn("No last sync time for Workspaces; skipping deletion step.");
    return;
  }

  try {
    const deletedWorkspaces: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Workspace"
    );

    logger.info(
      `Found ${deletedWorkspaces.length} deleted Workspaces since last sync.`
    );

    const rallyObjectIds = deletedWorkspaces.map((item) => item.ItemOID);
    if (!rallyObjectIds.length) {
      logger.debug("No deleted Workspaces to remove.");
      return;
    }

    logger.debug(`Deleted Workspace OIDs: ${rallyObjectIds.join(", ")}`);
    await deleteWorkspacesByRallyObjectIds(rallyObjectIds);
  } catch (err) {
    logger.error("Error upserting deleted Workspaces:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncWorkspaces(): Promise<void> {
  logger.info("Starting getAndSyncWorkspaces pipeline");
  await runUpsertPipeline<MappedWorkspace>({
    fetchFn: getWorkspacesFromRally,
    upsertFn: upsertWorkspaces,
    deleteFn: upsertDeletedWorkspaces,
    itemName: SYNC_ARTIFACTS.Workspace,
  });
  logger.info("Completed getAndSyncWorkspaces pipeline");
}
