// src/scripts/syncs/syncInitiatives.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import {
  fetchInitiativesSinceLastSync,
  Initiative,
} from "../../apis/initiative";
import { INITIATIVE_COLUMNS } from "../../schema/INITIATIVE_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { chunkArray } from "../utils/chunkArray";
import { fetchWithRetry } from "../../apis/fetchUtils";

// Fetch initiatives from Rally since last sync
export async function getInitiativesFromRally(): Promise<Initiative[]> {
  logger.info("Fetching Initiatives from Rally since last sync…");
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Initiative);
    if (!lastSyncTime) {
      logger.warn(
        "No last sync date found for Initiatives; returning empty list."
      );
      return [];
    }
    logger.debug(
      `Last sync date for Initiatives: ${lastSyncTime.toISOString()}`
    );
    const initiatives = await fetchWithRetry(() =>
      fetchInitiativesSinceLastSync(lastSyncTime)
    );
    logger.info(`Fetched ${initiatives.length} Initiatives from Rally.`);
    return initiatives;
  } catch (error) {
    logger.error("Error fetching Initiatives from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// CHUNK SIZE for upserts
const CHUNK_SIZE = 1000;

// Upsert initiatives into rally.Initiatives using chunked ON DUPLICATE KEY UPDATE
export async function upsertInitiatives(
  initiatives: Initiative[]
): Promise<void> {
  logger.info(
    `Starting upsert of ${initiatives.length} Initiatives into rally.Initiatives`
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
    logger.error("Error ensuring Initiatives table exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const now = new Date();
  const columns = INITIATIVE_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const chunks = chunkArray(initiatives, CHUNK_SIZE);

  let totalUpserted = 0;

  for (const chunk of chunks) {
    const rows: any[][] = [];
    for (const initiative of chunk) {
      const values = INITIATIVE_COLUMNS.map((col) =>
        col.getValue(initiative, now)
      );
      rows.push(values);
    }
    if (!rows.length) continue;

    const sql = `
      INSERT INTO \`rally\`.\`Initiatives\` (${columns.join(", ")})
      VALUES ${rows.map(() => placeholders).join(",\n")}
      ON DUPLICATE KEY UPDATE
        ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
    `;
    const flatValues = rows.flat();

    try {
      await connection.query(sql, flatValues);
      totalUpserted += rows.length;
      logger.info(
        `Upserted chunk of ${rows.length} Initiatives (total so far: ${totalUpserted})`
      );
    } catch (bulkErr) {
      logger.error("Upsert into rally.Initiatives failed for a chunk:", {
        error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
      });
      throw bulkErr;
    }
  }

  logger.info(`Upserted ${totalUpserted} Initiatives into rally.Initiatives`);
}

// Delete initiatives that have been deleted in Rally
export async function upsertDeletedInitiatives(): Promise<void> {
  logger.info("Checking for deleted Initiatives since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Initiative);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Initiatives; skipping deletion step.");
    return;
  }

  try {
    const connection = await dbPool;
    const deletedInitiatives: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Portfolio Item"
    );

    logger.info(
      `Found ${deletedInitiatives.length} deleted Initiatives since last sync.`
    );
    if (!deletedInitiatives.length) {
      logger.debug("No deleted Initiatives to remove.");
      return;
    }

    const oids = deletedInitiatives.map((item) => item.ItemOID);
    logger.debug(`Deleted Initiative OIDs: ${oids.join(", ")}`);

    // Use parameterized query for deletion
    const placeholders = oids.map(() => "?").join(", ");
    const deleteSql = `
      DELETE FROM \`rally\`.\`Initiatives\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

    await connection.query(deleteSql, oids);
    logger.info(
      `Deleted ${deletedInitiatives.length} Initiatives from rally.Initiatives`
    );
  } catch (err) {
    logger.error("Error upserting deleted Initiatives:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncInitiatives(): Promise<void> {
  logger.info("Starting getAndSyncInitiatives pipeline");
  await runUpsertPipeline<Initiative>({
    fetchFn: getInitiativesFromRally,
    upsertFn: upsertInitiatives,
    deleteFn: upsertDeletedInitiatives,
    itemName: SYNC_ARTIFACTS.Initiative,
  });
  logger.info("Completed getAndSyncInitiatives pipeline");
}

// Run if executed directly
if (require.main === module) {
  getAndSyncInitiatives().catch((err) => {
    logger.error("Sync initiatives encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
