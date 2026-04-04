import logger from "../../../scripts/logger";
import { runPipeline } from "../../../scripts/runners/insertScriptRunner";
import { fetchAllEpicsRaw } from "../fetch";
import { mapRallyEpics } from "../map";
import { adaptEpicsToMysqlRows } from "../mysql/adapter";
import { writeEpics } from "../mysql/writer";
import type { MappedEpic } from "../types";

export async function getEpicsFromRally(): Promise<MappedEpic[]> {
  logger.info("Fetching Epics from Rally...");

  try {
    const rawEpics = await fetchAllEpicsRaw();
    const epics = mapRallyEpics(rawEpics);
    logger.info(`Fetched ${epics.length} Epics from Rally.`);
    return epics;
  } catch (error) {
    logger.error("Error fetching Epics from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertEpics(epics: MappedEpic[]): Promise<void> {
  const rows = adaptEpicsToMysqlRows(epics);
  await writeEpics(rows);
}

export async function getAndInsertEpics(): Promise<void> {
  await runPipeline<MappedEpic>({
    fetchFn: getEpicsFromRally,
    insertFn: bulkInsertEpics,
    itemName: "Epics",
  });
}
