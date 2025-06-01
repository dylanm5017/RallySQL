// syncWorkspaces.ts

import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { fetchWorkspaces, Workspace } from "../../apis/workspaces";
import { WORKSPACE_COLUMNS } from "../../schema/WORKSPACE_COLUMNS";

// Fetch all workspaces from Rally (full refresh)
export async function getWorkspacesFromRally(): Promise<Workspace[]> {
  try {
    return await fetchWorkspaces();
  } catch (error) {
    console.error("Error fetching Workspaces from Rally:", error);
    return [];
  }
}

// Upsert workspaces into [rally].[Workspaces] using MERGE
export async function upsertWorkspaces(workspaces: Workspace[]): Promise<void> {
  const pool = await dbPool;
  await ensureTableExists(pool, "rally", "Workspaces", WORKSPACE_COLUMNS);

  const stagingFullName = "rally.Workspaces_Staging";
  const tvp = new sql.Table(stagingFullName);
  for (const col of WORKSPACE_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  const now = new Date();
  for (const workspace of workspaces) {
    const values = WORKSPACE_COLUMNS.map((col) => col.getValue(workspace, now));
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(
    `Bulk‐loaded ${workspaces.length} workspaces into [rally].[Workspaces_Staging]`
  );

  const bracket = (s: string) => `[${s}]`;
  const keyCols = ["rally_object_id"];
  const keySet = new Set(keyCols);

  const onClause = keyCols
    .map((k) => `Target.${bracket(k)} = Source.${bracket(k)}`)
    .join(" AND ");

  const nonKeyCols = WORKSPACE_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n      ");

  const allCols = WORKSPACE_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
        MERGE INTO [rally].[Workspaces] AS Target
        USING [rally].[Workspaces_Staging] AS Source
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
    `Merged ${workspaces.length} workspaces from staging into [rally].[Workspaces]`
  );

  await pool.request().query(`TRUNCATE TABLE [rally].[Workspaces_Staging];`);
  console.log(`Truncated [rally].[Workspaces_Staging]`);
}

// Delete workspaces that have been deleted in Rally
export async function upsertDeletedWorkspaces() {
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Workspace);
  if (!lastSyncTime) return;

  try {
    const pool = await dbPool;
    const deletedWorkspaces: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Workspace"
    );

    console.log(deletedWorkspaces);

    if (deletedWorkspaces.length > 0) {
      // log the deleted workspace OIDs for debugging
      console.log(
        `Found ${deletedWorkspaces.length} deleted workspaces since last sync:`,
        deletedWorkspaces.map((item) => item.ItemOID).join(", ")
      );
      const deleteOIDS = deletedWorkspaces
        .map((item) => item.ItemOID)
        .join(", ");
      const deleteSql = `
             DELETE FROM [rally].[Workspaces]
             WHERE rally_object_id IN (${deleteOIDS});
         `.trim();

      await pool.request().query(deleteSql);
      console.log(
        `Deleted ${deletedWorkspaces.length} workspaces from [rally].[Workspaces]`
      );
    } else {
      console.log("No deleted workspaces found since last sync.");
    }
  } catch (error: any) {
    throw new Error(`Error upserting deleted workspaces: ${error.message}`);
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncWorkspaces(): Promise<void> {
  await runUpsertPipeline<Workspace>({
    fetchFn: getWorkspacesFromRally,
    upsertFn: upsertWorkspaces,
    deleteFn: upsertDeletedWorkspaces,
    itemName: SYNC_ARTIFACTS.Workspace,
  });
}

// Run if executed directly
if (require.main === module) {
  getAndSyncWorkspaces().catch((err) => {
    console.error("Sync workspaces encountered an error:", err);
    process.exit(1);
  });
}
