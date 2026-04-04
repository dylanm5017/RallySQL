import logger from "../../../scripts/logger";
import { runPipeline } from "../../../scripts/runners/insertScriptRunner";
import { fetchAllInitiativesRaw } from "../fetch";
import { mapRallyInitiatives } from "../map";
import { adaptInitiativesToMysqlRows } from "../mysql/adapter";
import { writeInitiatives } from "../mysql/writer";
import type { MappedInitiative } from "../types";

export async function getInitiativesFromRally(): Promise<MappedInitiative[]> {
  logger.info("Fetching Initiatives from Rally...");

  try {
    const rawInitiatives = await fetchAllInitiativesRaw();
    const initiatives = mapRallyInitiatives(rawInitiatives);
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
  initiatives: MappedInitiative[]
): Promise<void> {
  const rows = adaptInitiativesToMysqlRows(initiatives);
  await writeInitiatives(rows);
}

export async function getAndInsertInitiatives(): Promise<void> {
  await runPipeline<MappedInitiative>({
    fetchFn: getInitiativesFromRally,
    insertFn: bulkInsertInitiatives,
    itemName: "Initiatives",
  });
}
