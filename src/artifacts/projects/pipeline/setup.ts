import logger from "../../../scripts/logger";
import { runPipeline } from "../../../scripts/runners/insertScriptRunner";
import { fetchAllProjectsRaw } from "../fetch";
import { mapRallyProjects } from "../map";
import { adaptProjectsToMysqlRows } from "../mysql/adapter";
import { writeProjects } from "../mysql/writer";
import type { MappedProject } from "../types";

export async function getProjectsFromRally(): Promise<MappedProject[]> {
  logger.info("Fetching Projects from Rally...");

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

export async function bulkInsertProjects(
  projects: MappedProject[]
): Promise<void> {
  const rows = adaptProjectsToMysqlRows(projects);
  await writeProjects(rows);
}

export async function getAndInsertProjects(): Promise<void> {
  await runPipeline<MappedProject>({
    fetchFn: getProjectsFromRally,
    insertFn: bulkInsertProjects,
    itemName: "Projects",
  });
}
