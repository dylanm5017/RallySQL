import { fetchAllFeatures, Feature } from "../../apis/features";
import { FEATURE_COLUMNS } from "../../schema/FEATURE_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Features from Rally
export async function getFeaturesFromRally(): Promise<Feature[]> {
  try {
    return await fetchAllFeatures();
  } catch (error) {
    console.error("Error fetching Features from Rally:", error);
    return [];
  }
}

export async function bulkInsertFeatures(features: Feature[]): Promise<void> {
  const pool = await dbPool;

  // Ensure the Features table exists
  await ensureTableExists(pool, "rally", "Features", FEATURE_COLUMNS);

  const tvp = new sql.Table("rally.Features");

  for (const col of FEATURE_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }

  const now = new Date();
  for (const feature of features) {
    const values = FEATURE_COLUMNS.map((col) => col.getValue(feature, now));
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(
    `Bulk‐loaded ${features.length} features into [rally].[Features]`
  );
}

export async function getAndInsertFeatures(): Promise<void> {
  // Kick off the pipeline with our shared helper:
  await runPipeline<Feature>({
    fetchFn: getFeaturesFromRally,
    insertFn: bulkInsertFeatures,
    itemName: "Features",
  });
}
