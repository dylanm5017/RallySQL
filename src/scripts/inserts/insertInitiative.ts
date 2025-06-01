// src/scripts/inserts/getAndInsertInitiatives.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";
import { Initiative, fetchAllInitiatives } from "../../apis/initiative";
import { INITIATIVE_COLUMNS } from "../../schema/INITIATIVE_COLUMNS";

// Retrieve the Initiatives from Rally
export async function getInitiativesFromRally(): Promise<Initiative[]> {
  logger.info("Fetching Initiatives from Rally…");
  try {
    const initiatives = await fetchAllInitiatives();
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
    `Starting bulk insert of ${initiatives.length} Initiatives into [rally].[Initiatives]`
  );

  const pool = await dbPool;

  // Ensure the Initiatives table exists
  try {
    logger.debug("Ensuring [rally].[Initiatives] and staging table exist");
    await ensureTableExists(pool, "rally", "Initiatives", INITIATIVE_COLUMNS);
    logger.info("[rally].[Initiatives] is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Initiatives:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // Build the TVP
  const tvp = new sql.Table("rally.Initiatives");
  for (const col of INITIATIVE_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[rally.Initiatives] TVP columns: ${INITIATIVE_COLUMNS.map(
      (c) => c.name
    ).join(", ")}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const initiative of initiatives) {
    const values = INITIATIVE_COLUMNS.map((col) =>
      col.getValue(initiative, now)
    );
    tvp.rows.add(...values);
  }
  logger.debug(
    `[rally.Initiatives] Populated TVP with ${tvp.rows.length} rows.`
  );

  // Execute bulk insert
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${initiatives.length} Initiatives into [rally].[Initiatives]`
    );
  } catch (bulkErr) {
    logger.error("Bulk insert into [rally].[Initiatives] failed:", {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });
    throw bulkErr;
  }
}

export async function getAndInsertInitiatives(): Promise<void> {
  await runPipeline<Initiative>({
    fetchFn: getInitiativesFromRally,
    insertFn: bulkInsertInitiatives,
    itemName: "Initiatives",
  });
}
