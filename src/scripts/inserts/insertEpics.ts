// src/scripts/inserts/getAndInsertEpics.ts

import logger from "../logger";
import { Epic, fetchAllEpics } from "../../apis/epics";
import { EPIC_COLUMNS } from "../../schema/EPIC_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Epics from Rally
export async function getEpicsFromRally(): Promise<Epic[]> {
  logger.info("Fetching Epics from Rally…");
  try {
    const epics = await fetchAllEpics();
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
  logger.info(
    `Starting bulk insert of ${epics.length} Epics into [rally].[Epics]`
  );

  const pool = await dbPool;

  // Ensure the Epics table exists
  try {
    logger.debug("Ensuring [rally].[Epics] and staging table exist");
    await ensureTableExists(pool, "rally", "Epics", EPIC_COLUMNS);
    logger.info("[rally].[Epics] is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Epics:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // Build the TVP
  const tvp = new sql.Table("rally.Epics");
  for (const col of EPIC_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[rally.Epics] TVP columns: ${EPIC_COLUMNS.map((c) => c.name).join(", ")}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const epic of epics) {
    const values = EPIC_COLUMNS.map((col) => col.getValue(epic, now));
    tvp.rows.add(...values);
  }
  logger.debug(`[rally.Epics] Populated TVP with ${tvp.rows.length} rows.`);

  // Execute bulk insert
  try {
    await pool.request().bulk(tvp);
    logger.info(`Bulk‐loaded ${epics.length} Epics into [rally].[Epics]`);
  } catch (bulkErr) {
    logger.error("Bulk insert into [rally].[Epics] failed:", {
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
