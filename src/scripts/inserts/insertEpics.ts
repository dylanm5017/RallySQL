// src/scripts/inserts/getAndInsertEpics.ts

import logger from "../logger";
import { Epic, fetchAllEpics } from "../../apis/epics";
import { EPIC_COLUMNS } from "../../schema/EPIC_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";
import { fetchWithRetry } from "../../apis/fetchUtils";

// Retrieve the Epics from Rally
export async function getEpicsFromRally(): Promise<Epic[]> {
  logger.info("Fetching Epics from Rally…");
  try {
    const epics = await fetchWithRetry(() => fetchAllEpics());
    logger.info(`Fetched ${epics.length} Epics from Rally.`);
    return epics;
  } catch (error) {
    logger.error("Error fetching Epics from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertEpics(epics: Epic[]): Promise<void> {
  logger.info(`Starting bulk insert of ${epics.length} Epics into rally.Epics`);

  const connection = await dbPool;

  // Ensure the Epics table exists
  try {
    logger.debug("Ensuring rally.Epics and staging table exist");
    await ensureTableExists(connection, "rally", "Epics", EPIC_COLUMNS);
    logger.info("rally.Epics is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Epics:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // Prepare multi-row insert values
  const now = new Date();
  const columns = EPIC_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const rows: any[][] = [];

  for (const epic of epics) {
    const values = EPIC_COLUMNS.map((col) => col.getValue(epic, now));
    rows.push(values);
  }

  if (rows.length === 0) {
    logger.info("No epics to insert.");
    return;
  }

  const sql = `
    INSERT INTO \`rally\`.\`Epics\` (${columns.join(", ")})
    VALUES ${rows.map(() => placeholders).join(",\n")}
    ON DUPLICATE KEY UPDATE
      ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
  `;

  // Execute bulk insert
  try {
    const flatValues = rows.flat();
    await connection.query(sql, flatValues);
    logger.info(`Bulk‐loaded ${epics.length} Epics into rally.Epics`);
  } catch (bulkErr) {
    logger.error("Bulk insert into rally.Epics failed:", {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });
    throw bulkErr;
  }
}

export async function getAndInsertEpics(): Promise<void> {
  await runPipeline<Epic>({
    fetchFn: getEpicsFromRally,
    insertFn: bulkInsertEpics,
    itemName: "Epics",
  });
}
