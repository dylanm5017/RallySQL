// src/scripts/inserts/getAndInsertCompanies.ts

import logger from "../logger";
import { fetchAllCompany, Company } from "../../apis/companies";
import { COMPANY_COLUMNS } from "../../schema/COMPANY_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Companies from Rally
export async function getCompaniesFromRally(): Promise<Company[]> {
  logger.info("Fetching Companies from Rally…");
  try {
    const companies = await fetchAllCompany();
    logger.info(`Fetched ${companies.length} Companies from Rally.`);
    return companies;
  } catch (error) {
    logger.error("Error fetching Companies from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertCompanies(companies: Company[]): Promise<void> {
  logger.info(
    `Starting bulk insert of ${companies.length} Companies into [rally].[Companies]`
  );

  const pool = await dbPool;

  // Ensure the Companies table exists
  try {
    logger.debug("Ensuring [rally].[Companies] and staging table exist");
    await ensureTableExists(pool, "rally", "Companies", COMPANY_COLUMNS);
    logger.info("[rally].[Companies] is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Companies:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  // Build the TVP
  const tvp = new sql.Table("rally.Companies");
  for (const col of COMPANY_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[rally.Companies] TVP columns: ${COMPANY_COLUMNS.map((c) => c.name).join(
      ", "
    )}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const comp of companies) {
    const values = COMPANY_COLUMNS.map((col) => col.getValue(comp, now));
    tvp.rows.add(...values);
  }
  logger.debug(`[rally.Companies] Populated TVP with ${tvp.rows.length} rows.`);

  // Execute bulk insert
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${companies.length} Companies into [rally].[Companies]`
    );
  } catch (bulkErr) {
    logger.error("Bulk insert into [rally].[Companies] failed:", {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });
    throw bulkErr;
  }
}

export async function getAndInsertCompanies(): Promise<void> {
  await runPipeline<Company>({
    fetchFn: getCompaniesFromRally,
    insertFn: bulkInsertCompanies,
    itemName: "Companies",
  });
}
