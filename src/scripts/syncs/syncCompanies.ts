// syncCompanies.ts

import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { Company, fetchAllCompany } from "../../apis/companies";
import { COMPANY_COLUMNS } from "../../schema/COMPANY_COLUMNS";

// Fetch all companies from Rally (full refresh)
export async function getCompaniesFromRally(): Promise<Company[]> {
  try {
    return await fetchAllCompany();
  } catch (error) {
    console.error("Error fetching Companies from Rally:", error);
    return [];
  }
}

// Upsert companies into [rally].[Companies] using MERGE
export async function upsertCompanies(companies: Company[]): Promise<void> {
  const pool = await dbPool;
  await ensureTableExists(pool, "rally", "Companies", COMPANY_COLUMNS);

  const stagingFullName = "rally.Companies_Staging";
  const tvp = new sql.Table(stagingFullName);
  for (const col of COMPANY_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  const now = new Date();
  for (const company of companies) {
    const values = COMPANY_COLUMNS.map((col) => col.getValue(company, now));
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(
    `Bulk‐loaded ${companies.length} companies into [rally].[Companies_Staging]`
  );

  const bracket = (s: string) => `[${s}]`;
  const keyCols = ["rally_object_id"];
  const keySet = new Set(keyCols);

  const onClause = keyCols
    .map((k) => `Target.${bracket(k)} = Source.${bracket(k)}`)
    .join(" AND ");

  const nonKeyCols = COMPANY_COLUMNS.map((c) => c.name).filter(
    (name) => !keySet.has(name)
  );
  const updateClause = nonKeyCols
    .map((colName) => `Target.${bracket(colName)} = Source.${bracket(colName)}`)
    .join(",\n      ");

  const allCols = COMPANY_COLUMNS.map((c) => c.name);
  const insertColsBr = allCols.map(bracket).join(", ");
  const insertVals = allCols.map((c) => `Source.${bracket(c)}`).join(", ");

  const mergeSql = `
        MERGE INTO [rally].[Companies] AS Target
        USING [rally].[Companies_Staging] AS Source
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
    `Merged ${companies.length} companies from staging into [rally].[Companies]`
  );

  await pool.request().query(`TRUNCATE TABLE [rally].[Companies_Staging];`);
  console.log(`Truncated [rally].[Companies_Staging]`);
}

// Delete companies that have been deleted in Rally
export async function upsertDeletedCompanies() {
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Company);
  if (!lastSyncTime) return;

  try {
    const pool = await dbPool;
    const deletedCompanies: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Company"
    );

    console.log(deletedCompanies);

    if (deletedCompanies.length > 0) {
      // log the deleted company OIDs for debugging
      console.log(
        `Found ${deletedCompanies.length} deleted companies since last sync:`,
        deletedCompanies.map((item) => item.ItemOID).join(", ")
      );
      const deleteOIDS = deletedCompanies
        .map((item) => item.ItemOID)
        .join(", ");
      const deleteSql = `
             DELETE FROM [rally].[Companies]
             WHERE rally_object_id IN (${deleteOIDS});
         `.trim();

      await pool.request().query(deleteSql);
      console.log(
        `Deleted ${deletedCompanies.length} companies from [rally].[Companies]`
      );
    } else {
      console.log("No deleted companies found since last sync.");
    }
  } catch (error: any) {
    throw new Error(`Error upserting deleted companies: ${error.message}`);
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncCompanies(): Promise<void> {
  await runUpsertPipeline<Company>({
    fetchFn: getCompaniesFromRally,
    upsertFn: upsertCompanies,
    deleteFn: upsertDeletedCompanies,
    itemName: SYNC_ARTIFACTS.Company,
  });
}

// Run if executed directly
if (require.main === module) {
  getAndSyncCompanies().catch((err) => {
    console.error("Sync companies encountered an error:", err);
    process.exit(1);
  });
}
