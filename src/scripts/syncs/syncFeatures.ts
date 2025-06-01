import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { Feature, fetchFeaturesSinceLastSync } from "../../apis/features";
import { FEATURE_COLUMNS } from "../../schema/FEATURE_COLUMNS";

// Fetch features from Rally since last sync
export async function getFeaturesFromRally(): Promise<Feature[]> {
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Feature);
    if (!lastSyncTime) {
      return [];
    }
    return await fetchFeaturesSinceLastSync(lastSyncTime);
  } catch (error) {
    console.error("Error fetching Features from Rally:", error);
    return [];
  }
}

// Upsert features into [rally].[features] using MERGE
export async function upsertFeatures(features: Feature[]): Promise<void> {
  const pool = await dbPool;
  await ensureTableExists(pool, "rally", "Features", FEATURE_COLUMNS);

  const stagingFullName = "rally.Features_Staging";
  const tvp = new sql.Table(stagingFullName);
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
    `Bulk‐loaded ${features.length} features into [rally].[Features_Staging]`
  );

  const bracket = (s: string) => `[${s}]`;
  const keyCols = ["rally_object_id"];
  const keySet = new Set(keyCols);

  const onClause = keyCols
    .map((k) => `Target.${bracket(k)} = Source.${bracket(k)}`)
    .join(" AND ");

  const nonKeyCols = FEATURE_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n      ");

  const allCols = FEATURE_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
        MERGE INTO [rally].[Features] AS Target
        USING [rally].[Features_Staging] AS Source
            ON ${onClause}
        WHEN MATCHED THEN
            UPDATE SET
                    ${updateClause}
        WHEN NOT MATCHED BY TARGET THEN
            INSERT (${insertColsBr})
            VALUES (${insertVals});
    `.trim();

  await pool.request().query(mergeSql);
  console.log(
    `Merged ${features.length} features from staging into [rally].[features]`
  );

  await pool.request().query(`TRUNCATE TABLE [rally].[Features_Staging];`);
  console.log(`Truncated [rally].[Features_Staging]`);
}

// Delete features that have been deleted in Rally
export async function upsertDeletedFeatures() {
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Feature);
  if (!lastSyncTime) return;

  try {
    const pool = await dbPool;
    const deletedFeatures: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Feature"
    );

    console.log(deletedFeatures);

    if (deletedFeatures.length > 0) {
      // log the deleted task OIDs for debugging
      console.log(
        `Found ${deletedFeatures.length} deleted features since last sync:`,
        deletedFeatures.map((item) => item.ItemOID).join(", ")
      );
      const deleteOIDS = deletedFeatures.map((item) => item.ItemOID).join(", ");
      const deleteSql = `
             DELETE FROM [rally].[Features]
             WHERE rally_object_id IN (${deleteOIDS});
         `.trim();

      await pool.request().query(deleteSql);
      console.log(
        `Deleted ${deletedFeatures.length} features from [rally].[features]`
      );
    } else {
      console.log("No deleted features found since last sync.");
    }
  } catch (error: any) {
    throw new Error(`Error upserting deleted features: ${error.message}`);
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncFeatures(): Promise<void> {
  await runUpsertPipeline<Feature>({
    fetchFn: getFeaturesFromRally,
    upsertFn: upsertFeatures,
    deleteFn: upsertDeletedFeatures,
    itemName: SYNC_ARTIFACTS.Feature,
  });
}

// Run if executed directly
if (require.main === module) {
  getAndSyncFeatures().catch((err) => {
    console.error("Sync features encountered an error:", err);
    process.exit(1);
  });
}
