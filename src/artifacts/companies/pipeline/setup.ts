import logger from "../../../scripts/logger";
import { runPipeline } from "../../../scripts/runners/insertScriptRunner";
import { fetchAllCompaniesRaw } from "../fetch";
import { mapRallyCompanies } from "../map";
import { adaptCompaniesToMysqlRows } from "../mysql/adapter";
import { writeCompanies } from "../mysql/writer";
import type { MappedCompany } from "../types";

export async function getCompaniesFromRally(): Promise<MappedCompany[]> {
  logger.info("Fetching Companies from Rally...");

  try {
    const rawCompanies = await fetchAllCompaniesRaw();
    const companies = mapRallyCompanies(rawCompanies);
    logger.info(`Fetched ${companies.length} Companies from Rally.`);
    return companies;
  } catch (error) {
    logger.error("Error fetching Companies from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertCompanies(
  companies: MappedCompany[]
): Promise<void> {
  const rows = adaptCompaniesToMysqlRows(companies);
  await writeCompanies(rows);
}

export async function getAndInsertCompanies(): Promise<void> {
  await runPipeline<MappedCompany>({
    fetchFn: getCompaniesFromRally,
    insertFn: bulkInsertCompanies,
    itemName: "Companies",
  });
}
