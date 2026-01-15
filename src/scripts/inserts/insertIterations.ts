// src/scripts/inserts/insertIterations.ts

import logger from "../logger";
import { fetchAllIterations } from "../../apis/iterations";
import { ITERATION_COLUMNS } from "../../schema/ITERATION_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../runners/insertScriptRunner";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { fetchWithRetry } from "../../apis/fetchUtils";
import { bulkUpsertInChunks } from "../utils/dbUtils";

export async function getIterationsFromRally(): Promise<any[]> {
  logger.info("Fetching Iterations from Rally…");
  try {
    const iterations = await fetchWithRetry(() => fetchAllIterations());
    logger.info(`Fetched ${iterations.length} Iterations from Rally.`);
    return iterations;
  } catch (error) {
    logger.error("Error fetching Iterations from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertIterations(iterations: any[]): Promise<void> {
  logger.info(
    `Starting bulk insert of ${iterations.length} Iterations into rally.Iterations`
  );

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.Iterations and staging table exist");
    await ensureTableExists(connection, "rally", "Iterations", ITERATION_COLUMNS);
    logger.info("rally.Iterations is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Iterations:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!iterations.length) {
    logger.info("No Iterations to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<any>({
    connection,
    table: "`rally`.`Iterations`",
    columns: ITERATION_COLUMNS.map((col) => col.name),
    getValues: (iteration) =>
      ITERATION_COLUMNS.map((col) => col.getValue(iteration, now)),
    items: iterations,
    chunkSize: 1000,
  });
}

export async function getAndInsertIterations(): Promise<void> {
  await runPipeline<any>({
    fetchFn: getIterationsFromRally,
    insertFn: bulkInsertIterations,
    itemName: "Iterations",
  });
}
