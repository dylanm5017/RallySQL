// src/scripts/inserts/getAndInsertEpics.ts

import logger from "../logger";
import { Epic, fetchAllEpics } from "../../apis/epics";
import { EPIC_COLUMNS } from "../../schema/EPIC_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../runners/insertScriptRunner";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { fetchWithRetry } from "../../apis/fetchUtils";
import { bulkUpsertInChunks } from "../utils/dbUtils";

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

  if (!epics.length) {
    logger.info("No Epics to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<Epic>({
    connection,
    table: "`rally`.`Epics`",
    columns: EPIC_COLUMNS.map((col) => col.name),
    getValues: (epic) => EPIC_COLUMNS.map((col) => col.getValue(epic, now)),
    items: epics,
    chunkSize: 1000,
  });
}

export async function getAndInsertEpics(): Promise<void> {
  await runPipeline<Epic>({
    fetchFn: getEpicsFromRally,
    insertFn: bulkInsertEpics,
    itemName: "Epics",
  });
}
