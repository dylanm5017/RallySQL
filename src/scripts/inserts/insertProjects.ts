// src/scripts/inserts/getAndInsertProjects.ts

import logger from "../logger";
import { fetchProjects } from "../../apis/projects";
import { PROJECT_COLUMNS } from "../../schema/PROJECT_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";
import { fetchWithRetry } from "../../apis/fetchUtils";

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

  // Prepare bulk insert values
  const now = new Date();
  const columns = PROJECT_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const rows: any[][] = [];

  for (const project of projects) {
    const values = PROJECT_COLUMNS.map((col) => col.getValue(project, now));
    rows.push(values);
  }

  if (rows.length === 0) {
    logger.info("No projects to insert.");
    return;
  }

  const sql = `
    INSERT INTO \`rally\`.\`Projects\` (${columns.join(", ")})
    VALUES ${rows.map(() => placeholders).join(",\n")}
    ON DUPLICATE KEY UPDATE
      ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
  `;

  // Execute bulk insert
  try {
    const flatValues = rows.flat();
    await connection.query(sql, flatValues);
    logger.info(`Bulk‐loaded ${projects.length} Projects into rally.Projects`);
  } catch (bulkErr) {
    logger.error("Bulk insert into rally.Projects failed:", {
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
