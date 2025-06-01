// src/scripts/inserts/getAndInsertProjects.ts

import logger from "../logger";
import { fetchProjects } from "../../apis/projects";
import { PROJECT_COLUMNS } from "../../schema/PROJECT_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Projects from Rally
export async function getProjectsFromRally(): Promise<any[]> {
  logger.info("Fetching Projects from Rally…");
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

export async function bulkInsertProjects(projects: any[]): Promise<void> {
  logger.info(
    `Starting bulk insert of ${projects.length} Projects into [rally].[Projects]`
  );

  const pool = await dbPool;

  // Ensure the Projects table exists
  try {
    logger.debug("Ensuring [rally].[Projects] and staging table exist");
    await ensureTableExists(pool, "rally", "Projects", PROJECT_COLUMNS);
    logger.info("[rally].[Projects] is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Projects:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // Build the TVP
  const tvp = new sql.Table("rally.Projects");
  for (const col of PROJECT_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[rally.Projects] TVP columns: ${PROJECT_COLUMNS.map((c) => c.name).join(
      ", "
    )}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const project of projects) {
    const values = PROJECT_COLUMNS.map((col) => col.getValue(project, now));
    tvp.rows.add(...values);
  }
  logger.debug(`[rally.Projects] Populated TVP with ${tvp.rows.length} rows.`);

  // Execute bulk insert
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${projects.length} Projects into [rally].[Projects]`
    );
  } catch (bulkErr) {
    logger.error("Bulk insert into [rally].[Projects] failed:", {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });
    throw bulkErr;
  }
}

// Kick off the pipeline with our shared helper:
export async function getAndInsertProjects(): Promise<void> {
  await runPipeline<any>({
    fetchFn: getProjectsFromRally,
    insertFn: bulkInsertProjects,
    itemName: "Projects",
  });
}
