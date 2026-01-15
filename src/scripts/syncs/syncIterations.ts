// src/scripts/syncs/syncIterations.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { runUpsertPipeline } from "../runners/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import {
  fetchIterationsSinceLastSync,
  Iteration,
} from "../../apis/iterations";
import { ITERATION_COLUMNS } from "../../schema/ITERATION_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { bulkUpsertInChunks } from "../utils/dbUtils";
import { fetchWithRetry } from "../../apis/fetchUtils";

export async function getIterationsFromRally(): Promise<Iteration[]> {
  logger.info("Fetching Iterations from Rally since last sync…");
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Iteration);
    if (!lastSyncTime) {
      logger.warn("No last sync date found for Iterations; returning empty list.");
      return [];
    }
    logger.debug(`Last sync date for Iterations: ${lastSyncTime.toISOString()}`);
    const iterations = await fetchWithRetry(() =>
      fetchIterationsSinceLastSync(lastSyncTime)
    );
    logger.info(`Fetched ${iterations.length} Iterations from Rally.`);
    return iterations;
  } catch (error) {
    logger.error("Error fetching Iterations from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

const CHUNK_SIZE = 1000;

export async function upsertIterations(iterations: Iteration[]): Promise<void> {
  logger.info(
    `Starting upsert of ${iterations.length} Iterations into rally.Iterations`
  );

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.Iterations and staging table exist");
    await ensureTableExists(connection, "rally", "Iterations", ITERATION_COLUMNS);
    logger.info("rally.Iterations is ready");
  } catch (err) {
    logger.error("Error ensuring Iterations table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!iterations.length) {
    logger.info("No Iterations to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<Iteration>({
    connection,
    table: "`rally`.`Iterations`",
    items: iterations,
    columns: ITERATION_COLUMNS.map((col) => col.name),
    getValues: (iteration) =>
      ITERATION_COLUMNS.map((col) => col.getValue(iteration, now)),
    chunkSize: CHUNK_SIZE,
  });
}

export async function upsertDeletedIterations(): Promise<void> {
  logger.info("Checking for deleted Iterations since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Iteration);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Iterations; skipping deletion step.");
    return;
  }

  try {
    const connection = await dbPool;
    const deletedIterations: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Iteration"
    );

    logger.info(
      `Found ${deletedIterations.length} deleted Iterations since last sync.`
    );
    if (deletedIterations.length === 0) {
      logger.debug("No deleted Iterations to remove.");
      return;
    }

    const oids = deletedIterations.map((item) => item.ItemOID);
    logger.debug(`Deleted Iteration OIDs: ${oids.join(", ")}`);

    const placeholders = oids.map(() => "?").join(", ");
    const deleteSql = `
      DELETE FROM \`rally\`.\`Iterations\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

    await connection.query(deleteSql, oids);
    logger.info(
      `Deleted ${deletedIterations.length} Iterations from rally.Iterations`
    );
  } catch (err) {
    logger.error("Error upserting deleted Iterations:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncIterations(): Promise<void> {
  logger.info("Starting getAndSyncIterations pipeline");
  await runUpsertPipeline<Iteration>({
    fetchFn: getIterationsFromRally,
    upsertFn: upsertIterations,
    deleteFn: upsertDeletedIterations,
    itemName: SYNC_ARTIFACTS.Iteration,
  });
  logger.info("Completed getAndSyncIterations pipeline");
}

if (require.main === module) {
  getAndSyncIterations().catch((err) => {
    logger.error("Sync Iterations encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
