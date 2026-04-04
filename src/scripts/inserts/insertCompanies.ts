// src/scripts/inserts/getAndInsertCompanies.ts

import logger from "../logger";
import { fetchAllCompany, Company } from "../../apis/companies";
import { COMPANY_COLUMNS } from "../../schema/COMPANY_COLUMNS";
import { dbPool } from "../../clients/dbClient";

import { ensureTableExists } from "../create/createTableIfNotExists";
import { fetchWithRetry } from "../../apis/fetchUtils";
import { bulkUpsertInChunks } from "../utils/dbUtils";
import { runPipeline } from "../runners/insertScriptRunner";

// Retrieve the Companies from Rally
export async function getCompaniesFromRally(): Promise<Company[]> {
  logger.info("Fetching Companies from Rally…");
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

export async function bulkInsertCompanies(companies: Company[]): Promise<void> {
  logger.info(
    `Starting bulk insert of ${companies.length} Companies into rally.Companies`
  );

  const connection = await dbPool;

  // Ensure the Companies table exists
  try {
    logger.debug("Ensuring rally.Companies and staging table exist");
    await ensureTableExists(connection, "rally", "Companies", COMPANY_COLUMNS);
    logger.info("rally.Companies is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Companies:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!companies.length) {
    logger.info("No Companies to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<Company>({
    connection,
    table: "`rally`.`Companies`",
    columns: COMPANY_COLUMNS.map((col) => col.name),
    getValues: (company) =>
      COMPANY_COLUMNS.map((col) => col.getValue(company, now)),
    items: companies,
    chunkSize: 1000,
  });
}

export async function getAndInsertCompanies(): Promise<void> {
  await runPipeline<Company>({
    fetchFn: getCompaniesFromRally,
    insertFn: bulkInsertCompanies,
    itemName: "Companies",
  });
}
