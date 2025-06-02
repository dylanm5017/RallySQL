// src/scripts/syncs/syncCompanies.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { Company, fetchAllCompany } from "../../apis/companies";
import { COMPANY_COLUMNS } from "../../schema/COMPANY_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { chunkArray } from "../utils/chunkArray";
import { fetchWithRetry } from "../../apis/fetchUtils";

// Fetch all companies from Rally (full refresh)
export async function getCompaniesFromRally(): Promise<Company[]> {
  logger.info("Fetching all Companies from Rally for upsert…");
  try {
    const companies = await fetchWithRetry(() => fetchAllCompany());
    logger.info(`Fetched ${companies.length} Companies from Rally.`);
    return companies;
  } catch (error) {
    logger.error("Error fetching Companies from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// Upsert companies into rally.Companies using chunked ON DUPLICATE KEY UPDATE
const CHUNK_SIZE = 1000;

export async function upsertCompanies(companies: Company[]): Promise<void> {
  logger.info(
    `Starting upsert of ${companies.length} Companies into rally.Companies`
  );

  const connection = await dbPool;

  // Ensure the Companies table exists
  try {
    logger.debug("Ensuring rally.Companies and staging table exist");
    await ensureTableExists(connection, "rally", "Companies", COMPANY_COLUMNS);
    logger.info("rally.Companies is ready");
  } catch (err) {
    logger.error("Error ensuring Companies table exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // Bulk upsert in chunks
  const now = new Date();
  const columns = COMPANY_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const chunks = chunkArray(companies, CHUNK_SIZE);

  let totalUpserted = 0;

  for (const chunk of chunks) {
    const rows: any[][] = [];
    for (const company of chunk) {
      const values = COMPANY_COLUMNS.map((col) => col.getValue(company, now));
      rows.push(values);
    }
    if (!rows.length) continue;

    const sql = `
      INSERT INTO \`rally\`.\`Companies\` (${columns.join(", ")})
      VALUES ${rows.map(() => placeholders).join(",\n")}
      ON DUPLICATE KEY UPDATE
        ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
    `;
    const flatValues = rows.flat();

    try {
      await connection.query(sql, flatValues);
      totalUpserted += rows.length;
      logger.info(
        `Upserted chunk of ${rows.length} Companies (total so far: ${totalUpserted})`
      );
    } catch (bulkErr) {
      logger.error("Upsert into rally.Companies failed for a chunk:", {
        error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
      });
      throw bulkErr;
    }
  }

  logger.info(`Upserted ${totalUpserted} Companies into rally.Companies`);
}

// Delete companies that have been deleted in Rally
export async function upsertDeletedCompanies(): Promise<void> {
  logger.info("Checking for deleted Companies since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Company);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Companies; skipping deletion step.");
    return;
  }

  try {
    const connection = await dbPool;
    const deletedCompanies: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Company"
    );

    logger.info(
      `Found ${deletedCompanies.length} deleted Companies since last sync.`
    );
    if (!deletedCompanies.length) {
      logger.debug("No deleted Companies to remove.");
      return;
    }

    const oids = deletedCompanies.map((item) => item.ItemOID);
    logger.debug(`Deleted Company OIDs: ${oids.join(", ")}`);

    // Use parameterized query for deletion
    const placeholders = oids.map(() => "?").join(", ");
    const deleteSql = `
      DELETE FROM \`rally\`.\`Companies\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

    await connection.query(deleteSql, oids);
    logger.info(
      `Deleted ${deletedCompanies.length} Companies from rally.Companies`
    );
  } catch (err) {
    logger.error("Error upserting deleted Companies:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncCompanies(): Promise<void> {
  logger.info("Starting getAndSyncCompanies pipeline");
  await runUpsertPipeline<Company>({
    fetchFn: getCompaniesFromRally,
    upsertFn: upsertCompanies,
    deleteFn: upsertDeletedCompanies,
    itemName: SYNC_ARTIFACTS.Company,
  });
  logger.info("Completed getAndSyncCompanies pipeline");
}

// Run if executed directly
if (require.main === module) {
  getAndSyncCompanies().catch((err) => {
    logger.error("Sync companies encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
