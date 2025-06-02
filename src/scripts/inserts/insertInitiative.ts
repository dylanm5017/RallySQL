// src/scripts/inserts/getAndInsertInitiatives.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../runners/insertScriptRunner";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { Initiative, fetchAllInitiatives } from "../../apis/initiative";
import { INITIATIVE_COLUMNS } from "../../schema/INITIATIVE_COLUMNS";
import { fetchWithRetry } from "../../apis/fetchUtils";
import { bulkUpsertInChunks } from "../utils/dbUtils";

// Retrieve the Initiatives from Rally
export async function getInitiativesFromRally(): Promise<Initiative[]> {
  logger.info("Fetching Initiatives from Rally…");
  try {
    const initiatives = await fetchWithRetry(() => fetchAllInitiatives());
    logger.info(`Fetched ${initiatives.length} Initiatives from Rally.`);
    return initiatives;
  } catch (error) {
    logger.error("Error fetching Initiatives from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertInitiatives(
  initiatives: Initiative[]
): Promise<void> {
  logger.info(
    `Starting bulk insert of ${initiatives.length} Initiatives into rally.Initiatives`
  );

  const connection = await dbPool;

  // Ensure the Initiatives table exists
  try {
    logger.debug("Ensuring rally.Initiatives and staging table exist");
    await ensureTableExists(
      connection,
      "rally",
      "Initiatives",
      INITIATIVE_COLUMNS
    );
    logger.info("rally.Initiatives is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Initiatives:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!initiatives.length) {
    logger.info("No Initiatives to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<Initiative>({
    connection,
    table: "`rally`.`Initiatives`",
    columns: INITIATIVE_COLUMNS.map((col) => col.name),
    getValues: (initiative) =>
      INITIATIVE_COLUMNS.map((col) => col.getValue(initiative, now)),
    items: initiatives,
    chunkSize: 1000, // Adjust chunk size as needed
  });
}

export async function getAndInsertInitiatives(): Promise<void> {
  await runPipeline<Initiative>({
    fetchFn: getInitiativesFromRally,
    insertFn: bulkInsertInitiatives,
    itemName: "Initiatives",
  });
}
