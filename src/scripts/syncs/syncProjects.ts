// syncProjects.ts

import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { fetchProjects, Project } from "../../apis/projects";
import { PROJECT_COLUMNS } from "../../schema/PROJECT_COLUMNS";

// Fetch all projects from Rally (full refresh)
export async function getProjectsFromRally(): Promise<Project[]> {
  try {
    return await fetchProjects();
  } catch (error) {
    console.error("Error fetching Projects from Rally:", error);
    return [];
  }
}

// Upsert projects into [rally].[Projects] using MERGE
export async function upsertProjects(projects: Project[]): Promise<void> {
  const pool = await dbPool;
  await ensureTableExists(pool, "rally", "Projects", PROJECT_COLUMNS);

  const stagingFullName = "rally.Projects_Staging";
  const tvp = new sql.Table(stagingFullName);
  for (const col of PROJECT_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  const now = new Date();
  for (const project of projects) {
    const values = PROJECT_COLUMNS.map((col) => col.getValue(project, now));
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(
    `Bulk‐loaded ${projects.length} projects into [rally].[Projects_Staging]`
  );

  const bracket = (s: string) => `[${s}]`;
  const keyCols = ["rally_object_id"];
  const keySet = new Set(keyCols);

  const onClause = keyCols
    .map((k) => `Target.${bracket(k)} = Source.${bracket(k)}`)
    .join(" AND ");

  const nonKeyCols = PROJECT_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n      ");

  const allCols = PROJECT_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
        MERGE INTO [rally].[Projects] AS Target
        USING [rally].[Projects_Staging] AS Source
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
    `Merged ${projects.length} projects from staging into [rally].[Projects]`
  );

  await pool.request().query(`TRUNCATE TABLE [rally].[Projects_Staging];`);
  console.log(`Truncated [rally].[Projects_Staging]`);
}

// Delete projects that have been deleted in Rally
export async function upsertDeletedProjects() {
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Project);
  if (!lastSyncTime) return;

  try {
    const pool = await dbPool;
    const deletedProjects: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Project"
    );

    console.log(deletedProjects);

    if (deletedProjects.length > 0) {
      // log the deleted project OIDs for debugging
      console.log(
        `Found ${deletedProjects.length} deleted projects since last sync:`,
        deletedProjects.map((item) => item.ItemOID).join(", ")
      );
      const deleteOIDS = deletedProjects.map((item) => item.ItemOID).join(", ");
      const deleteSql = `
             DELETE FROM [rally].[Projects]
             WHERE rally_object_id IN (${deleteOIDS});
         `.trim();

      await pool.request().query(deleteSql);
      console.log(
        `Deleted ${deletedProjects.length} projects from [rally].[Projects]`
      );
    } else {
      console.log("No deleted projects found since last sync.");
    }
  } catch (error: any) {
    throw new Error(`Error upserting deleted projects: ${error.message}`);
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncProjects(): Promise<void> {
  await runUpsertPipeline<Project>({
    fetchFn: getProjectsFromRally,
    upsertFn: upsertProjects,
    deleteFn: upsertDeletedProjects,
    itemName: SYNC_ARTIFACTS.Project,
  });
}

// Run if executed directly
if (require.main === module) {
  getAndSyncProjects().catch((err) => {
    console.error("Sync projects encountered an error:", err);
    process.exit(1);
  });
}
