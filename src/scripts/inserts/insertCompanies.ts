// src/scripts/inserts/getAndInsertCompanies.ts

import logger from "../logger";
import { fetchAllCompany, Company } from "../../apis/companies";
import { COMPANY_COLUMNS } from "../../schema/COMPANY_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";
import { fetchWithRetry } from "../../apis/fetchUtils";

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

  // Build parameterized bulk insert values
  const now = new Date();
  const columns = COMPANY_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";
  const rows: any[][] = [];

  for (const comp of companies) {
    const values = COMPANY_COLUMNS.map((col) => col.getValue(comp, now));
    rows.push(values);
  }

  if (rows.length === 0) {
    logger.info("No companies to insert.");
    return;
  }

  const sql = `
    INSERT INTO \`rally\`.\`Companies\` (${columns.join(", ")})
    VALUES ${rows.map(() => placeholders).join(",\n")}
    ON DUPLICATE KEY UPDATE
      ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
  `;

  // Execute bulk insert
  try {
    const flatValues = rows.flat();
    await connection.query(sql, flatValues);
    logger.info(
      `Bulk‐loaded ${companies.length} Companies into rally.Companies`
    );
  } catch (bulkErr) {
    logger.error("Bulk insert into rally.Companies failed:", {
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
