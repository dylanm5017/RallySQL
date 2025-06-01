// syncEpics.ts

import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { Epic, fetchEpicsSinceLastSync } from "../../apis/epics";
import { EPIC_COLUMNS } from "../../schema/EPIC_COLUMNS";

// Fetch epics from Rally since last sync
export async function getEpicsFromRally(): Promise<Epic[]> {
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Epic);
    if (!lastSyncTime) {
      return [];
    }
    return await fetchEpicsSinceLastSync(lastSyncTime);
  } catch (error) {
    console.error("Error fetching Epics from Rally:", error);
    return [];
  }
}

// Upsert epics into [rally].[Epics] using MERGE
export async function upsertEpics(epics: Epic[]): Promise<void> {
  const pool = await dbPool;
  await ensureTableExists(pool, "rally", "Epics", EPIC_COLUMNS);

  const stagingFullName = "rally.Epics_Staging";
  const tvp = new sql.Table(stagingFullName);
  for (const col of EPIC_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  const now = new Date();
  for (const epic of epics) {
    const values = EPIC_COLUMNS.map((col) => col.getValue(epic, now));
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(`Bulk‐loaded ${epics.length} epics into [rally].[Epics_Staging]`);

  const bracket = (s: string) => `[${s}]`;
  const keyCols = ["rally_object_id"];
  const keySet = new Set(keyCols);

  const onClause = keyCols
    .map((k) => `Target.${bracket(k)} = Source.${bracket(k)}`)
    .join(" AND ");

  const nonKeyCols = EPIC_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n      ");

  const allCols = EPIC_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
        MERGE INTO [rally].[Epics] AS Target
        USING [rally].[Epics_Staging] AS Source
            ON ${onClause}
        WHEN MATCHED THEN
            UPDATE SET
                    ${updateClause}
        WHEN NOT MATCHED BY TARGET THEN
            INSERT (${insertColsBr})
            VALUES (${insertVals});
    `.trim();

  await pool.request().query(mergeSql);
  console.log(`Merged ${epics.length} epics from staging into [rally].[Epics]`);

  await pool.request().query(`TRUNCATE TABLE [rally].[Epics_Staging];`);
  console.log(`Truncated [rally].[Epics_Staging]`);
}

// Delete epics that have been deleted in Rally
export async function upsertDeletedEpics() {
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Epic);
  if (!lastSyncTime) return;

  try {
    const pool = await dbPool;
    const deletedEpics: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Portfolio Item"
    );

    console.log(deletedEpics);

    if (deletedEpics.length > 0) {
      // log the deleted epic OIDs for debugging
      console.log(
        `Found ${deletedEpics.length} deleted epics since last sync:`,
        deletedEpics.map((item) => item.ItemOID).join(", ")
      );
      const deleteOIDS = deletedEpics.map((item) => item.ItemOID).join(", ");
      const deleteSql = `
             DELETE FROM [rally].[Epics]
             WHERE rally_object_id IN (${deleteOIDS});
         `.trim();

      await pool.request().query(deleteSql);
      console.log(`Deleted ${deletedEpics.length} epics from [rally].[Epics]`);
    } else {
      console.log("No deleted epics found since last sync.");
    }
  } catch (error: any) {
    throw new Error(`Error upserting deleted epics: ${error.message}`);
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncEpics(): Promise<void> {
  await runUpsertPipeline<Epic>({
    fetchFn: getEpicsFromRally,
    upsertFn: upsertEpics,
    deleteFn: upsertDeletedEpics,
    itemName: SYNC_ARTIFACTS.Epic,
  });
}

// Run if executed directly
if (require.main === module) {
  getAndSyncEpics().catch((err) => {
    console.error("Sync epics encountered an error:", err);
    process.exit(1);
  });
}
