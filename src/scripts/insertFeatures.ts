import { fetchAllFeatures, Feature } from "../apis/features";
import { FEATURE_COLUMNS } from "../schema/FEATURE_COLUMNS";
import { dbPool } from "../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "./scriptRunner";

// Retrieve the Features from Rally
export async function getFeaturesFromRally(): Promise<Feature[]> {
  try {
    return await fetchAllFeatures();
  } catch (error) {
    console.error("🚨 Error fetching Features from Rally:", error);
    return [];
  }
}

export async function bulkInsertFeatures(features: Feature[]): Promise<void> {
  const pool = await dbPool;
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
    `✅ Bulk‐loaded ${features.length} features into [rally].[Features]`
  );
}

// Kick off the pipeline with our shared helper:
runPipeline<Feature>({
  fetchFn: getFeaturesFromRally,
  insertFn: bulkInsertFeatures,
  itemName: "Features",
});
