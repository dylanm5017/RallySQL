import { Epic, fetchAllEpics } from "../../apis/epics";
import { EPIC_COLUMNS } from "../../schema/EPIC_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Epics from Rally
export async function getEpicsFromRally(): Promise<Epic[]> {
  try {
    return await fetchAllEpics();
  } catch (error) {
    console.error("Error fetching Epics from Rally:", error);
    return [];
  }
}

export async function bulkInsertEpics(epics: Epic[]): Promise<void> {
  const pool = await dbPool;

  // Ensure the Epics table exists
  await ensureTableExists(pool, "rally", "Epics", EPIC_COLUMNS);

  const tvp = new sql.Table("rally.Epics");

  for (const col of EPIC_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }

  const now = new Date();
  for (const epic of epics) {
    const values = EPIC_COLUMNS.map((col) => col.getValue(epic, now));
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(`Bulk‐loaded ${epics.length} epics into [rally].[Epics]`);
}

export async function getAndInsertEpics(): Promise<void> {
  // Kick off the pipeline with our shared helper:
  await runPipeline<Epic>({
    fetchFn: getEpicsFromRally,
    insertFn: bulkInsertEpics,
    itemName: "Epics",
  });
}
