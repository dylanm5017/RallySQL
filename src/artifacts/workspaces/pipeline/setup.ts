import logger from "../../../scripts/logger";
import { runPipeline } from "../../../scripts/runners/insertScriptRunner";
import { fetchAllWorkspacesRaw } from "../fetch";
import { mapRallyWorkspaces } from "../map";
import { adaptWorkspacesToMysqlRows } from "../mysql/adapter";
import { writeWorkspaces } from "../mysql/writer";
import type { MappedWorkspace } from "../types";

export async function getWorkspacesFromRally(): Promise<MappedWorkspace[]> {
  logger.info("Fetching Workspaces from Rally...");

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

export async function bulkInsertWorkspaces(
  workspaces: MappedWorkspace[]
): Promise<void> {
  const rows = adaptWorkspacesToMysqlRows(workspaces);
  await writeWorkspaces(rows);
}

export async function getAndInsertWorkspaces(): Promise<void> {
  await runPipeline<MappedWorkspace>({
    fetchFn: getWorkspacesFromRally,
    insertFn: bulkInsertWorkspaces,
    itemName: "Workspaces",
  });
}
