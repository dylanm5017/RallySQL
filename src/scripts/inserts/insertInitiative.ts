// src/scripts/inserts/getAndInsertInitiatives.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";
import { Initiative, fetchAllInitiatives } from "../../apis/initiative";
import { INITIATIVE_COLUMNS } from "../../schema/INITIATIVE_COLUMNS";
import { fetchWithRetry } from "../../apis/fetchUtils";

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

  // Prepare bulk insert
  const now = new Date();
  const columns = INITIATIVE_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const rows: any[][] = [];

  for (const initiative of initiatives) {
    const values = INITIATIVE_COLUMNS.map((col) =>
      col.getValue(initiative, now)
    );
    rows.push(values);
  }

  if (rows.length === 0) {
    logger.info("No initiatives to insert.");
    return;
  }

  const sql = `
    INSERT INTO \`rally\`.\`Initiatives\` (${columns.join(", ")})
    VALUES ${rows.map(() => placeholders).join(",\n")}
    ON DUPLICATE KEY UPDATE
      ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
  `;

  // Execute bulk insert
  try {
    const flatValues = rows.flat();
    await connection.query(sql, flatValues);
    logger.info(
      `Bulk‐loaded ${initiatives.length} Initiatives into rally.Initiatives`
    );
  } catch (bulkErr) {
    logger.error("Bulk insert into rally.Initiatives failed:", {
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
