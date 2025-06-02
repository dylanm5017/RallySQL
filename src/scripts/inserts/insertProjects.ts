// src/scripts/inserts/getAndInsertProjects.ts

import logger from "../logger";
import { fetchProjects } from "../../apis/projects";
import { PROJECT_COLUMNS } from "../../schema/PROJECT_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../runners/insertScriptRunner";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { fetchWithRetry } from "../../apis/fetchUtils";
import { bulkUpsertInChunks } from "../utils/dbUtils";

// Retrieve the Projects from Rally
export async function getProjectsFromRally(): Promise<any[]> {
  logger.info("Fetching Projects from Rally…");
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

export async function bulkInsertProjects(projects: any[]): Promise<void> {
  logger.info(
    `Starting bulk insert of ${projects.length} Projects into rally.Projects`
  );

  const connection = await dbPool;

  // Ensure the Projects table exists
  try {
    logger.debug("Ensuring rally.Projects and staging table exist");
    await ensureTableExists(connection, "rally", "Projects", PROJECT_COLUMNS);
    logger.info("rally.Projects is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Projects:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!projects.length) {
    logger.info("No Projects to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<any>({
    connection,
    table: "`rally`.`Projects`", // backticks for MySQL
    columns: PROJECT_COLUMNS.map((col) => col.name),
    getValues: (project) =>
      PROJECT_COLUMNS.map((col) => col.getValue(project, now)),
    items: projects,
    chunkSize: 1000,
  });
}

// Kick off the pipeline with our shared helper:
export async function getAndInsertProjects(): Promise<void> {
  await runPipeline<any>({
    fetchFn: getProjectsFromRally,
    insertFn: bulkInsertProjects,
    itemName: "Projects",
  });
}
