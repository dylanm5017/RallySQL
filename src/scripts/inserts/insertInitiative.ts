import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";
import { Initiative, fetchAllInitiatives } from "../../apis/initiative";
import { INITIATIVE_COLUMNS } from "../../schema/INITIATIVE_COLUMNS";

// Retrieve the Initiatives from Rally
export async function getInitiativesFromRally(): Promise<Initiative[]> {
  try {
    return await fetchAllInitiatives();
  } catch (error) {
    console.error("Error fetching Initiatives from Rally:", error);
    return [];
  }
}

export async function bulkInsertInitiatives(
  Initiatives: Initiative[]
): Promise<void> {
  const pool = await dbPool;

  // Ensure the Initiatives table exists
  await ensureTableExists(pool, "rally", "Initiatives", INITIATIVE_COLUMNS);

  const tvp = new sql.Table("rally.Initiatives");

  for (const col of INITIATIVE_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }

  const now = new Date();
  for (const Initiative of Initiatives) {
    const values = INITIATIVE_COLUMNS.map((col) =>
      col.getValue(Initiative, now)
    );
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(
    `Bulk‐loaded ${Initiatives.length} Initiatives into [rally].[Initiatives]`
  );
}

export async function getAndInsertInitiatives(): Promise<void> {
  // Kick off the pipeline with our shared helper:
  await runPipeline<Initiative>({
    fetchFn: getInitiativesFromRally,
    insertFn: bulkInsertInitiatives,
    itemName: "Initiatives",
  });
}
