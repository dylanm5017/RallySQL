import { fetchDeletedItems, type DeletedItem } from "../../../apis/deletedItems";
import logger from "../../../scripts/logger";
import { getLastSyncDate } from "../../../scripts/gets/getLastSyncDate";
import { SYNC_ARTIFACTS } from "../../../scripts/main";
import { runUpsertPipeline } from "../../../scripts/runners/upsertScriptRunner";
import { fetchAllCompaniesRaw } from "../fetch";
import { mapRallyCompanies } from "../map";
import { adaptCompaniesToMysqlRows } from "../mysql/adapter";
import {
  deleteCompaniesByRallyObjectIds,
  writeCompanies,
} from "../mysql/writer";
import type { MappedCompany } from "../types";

export async function getCompaniesFromRally(): Promise<MappedCompany[]> {
  logger.info("Fetching all Companies from Rally for upsert...");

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

export async function upsertCompanies(companies: MappedCompany[]): Promise<void> {
  const rows = adaptCompaniesToMysqlRows(companies);
  await writeCompanies(rows);
}

export async function upsertDeletedCompanies(): Promise<void> {
  logger.info("Checking for deleted Companies since last sync...");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Company);

  if (!lastSyncTime) {
    logger.warn("No last sync time for Companies; skipping deletion step.");
    return;
  }

  try {
    const deletedCompanies: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Company"
    );

    logger.info(
      `Found ${deletedCompanies.length} deleted Companies since last sync.`
    );

    const rallyObjectIds = deletedCompanies.map((item) => item.ItemOID);
    if (!rallyObjectIds.length) {
      logger.debug("No deleted Companies to remove.");
      return;
    }

    logger.debug(`Deleted Company OIDs: ${rallyObjectIds.join(", ")}`);
    await deleteCompaniesByRallyObjectIds(rallyObjectIds);
  } catch (err) {
    logger.error("Error upserting deleted Companies:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

export async function getAndSyncCompanies(): Promise<void> {
  logger.info("Starting getAndSyncCompanies pipeline");
  await runUpsertPipeline<MappedCompany>({
    fetchFn: getCompaniesFromRally,
    upsertFn: upsertCompanies,
    deleteFn: upsertDeletedCompanies,
    itemName: SYNC_ARTIFACTS.Company,
  });
  logger.info("Completed getAndSyncCompanies pipeline");
}
