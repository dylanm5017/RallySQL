// syncInitiatives.ts

import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";

import { INITIATIVE_COLUMNS } from "../../schema/INITIATIVE_COLUMNS";
import {
  fetchInitiativesSinceLastSync,
  Initiative,
} from "../../apis/initiative";

// Fetch initiatives from Rally since last sync
export async function getInitiativesFromRally(): Promise<Initiative[]> {
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Initiative);
    if (!lastSyncTime) {
      return [];
    }
    return await fetchInitiativesSinceLastSync(lastSyncTime);
  } catch (error) {
    console.error("Error fetching Initiatives from Rally:", error);
    return [];
  }
}

// Upsert initiatives into [rally].[Initiatives] using MERGE
export async function upsertInitiatives(
  initiatives: Initiative[]
): Promise<void> {
  const pool = await dbPool;
  await ensureTableExists(pool, "rally", "Initiatives", INITIATIVE_COLUMNS);

  const stagingFullName = "rally.Initiatives_Staging";
  const tvp = new sql.Table(stagingFullName);
  for (const col of INITIATIVE_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  const now = new Date();
  for (const initiative of initiatives) {
    const values = INITIATIVE_COLUMNS.map((col) =>
      col.getValue(initiative, now)
    );
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(
    `Bulk‐loaded ${initiatives.length} initiatives into [rally].[Initiatives_Staging]`
  );

  const bracket = (s: string) => `[${s}]`;
  const keyCols = ["rally_object_id"];
  const keySet = new Set(keyCols);

  const onClause = keyCols
    .map((k) => `Target.${bracket(k)} = Source.${bracket(k)}`)
    .join(" AND ");

  const nonKeyCols = INITIATIVE_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n      ");

  const allCols = INITIATIVE_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
        MERGE INTO [rally].[Initiatives] AS Target
        USING [rally].[Initiatives_Staging] AS Source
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
    `Merged ${initiatives.length} initiatives from staging into [rally].[Initiatives]`
  );

  await pool.request().query(`TRUNCATE TABLE [rally].[Initiatives_Staging];`);
  console.log(`Truncated [rally].[Initiatives_Staging]`);
}

// Delete initiatives that have been deleted in Rally
export async function upsertDeletedInitiatives() {
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Initiative);
  if (!lastSyncTime) return;

  try {
    const pool = await dbPool;
    const deletedInitiatives: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Portfolio Item"
    );

    console.log(deletedInitiatives);

    if (deletedInitiatives.length > 0) {
      // log the deleted initiative OIDs for debugging
      console.log(
        `Found ${deletedInitiatives.length} deleted initiatives since last sync:`,
        deletedInitiatives.map((item) => item.ItemOID).join(", ")
      );
      const deleteOIDS = deletedInitiatives
        .map((item) => item.ItemOID)
        .join(", ");
      const deleteSql = `
             DELETE FROM [rally].[Initiatives]
             WHERE rally_object_id IN (${deleteOIDS});
         `.trim();

      await pool.request().query(deleteSql);
      console.log(
        `Deleted ${deletedInitiatives.length} initiatives from [rally].[Initiatives]`
      );
    } else {
      console.log("No deleted initiatives found since last sync.");
    }
  } catch (error: any) {
    throw new Error(`Error upserting deleted initiatives: ${error.message}`);
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncInitiatives(): Promise<void> {
  await runUpsertPipeline<Initiative>({
    fetchFn: getInitiativesFromRally,
    upsertFn: upsertInitiatives,
    deleteFn: upsertDeletedInitiatives,
    itemName: SYNC_ARTIFACTS.Initiative,
  });
}

// Run if executed directly
if (require.main === module) {
  getAndSyncInitiatives().catch((err) => {
    console.error("Sync initiatives encountered an error:", err);
    process.exit(1);
  });
}
