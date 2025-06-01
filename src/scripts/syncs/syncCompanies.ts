// src/scripts/syncs/syncCompanies.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { ensureTableExists } from "../utils/ensureTableExists";
import { runUpsertPipeline } from "../utils/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";

import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { Company, fetchAllCompany } from "../../apis/companies";
import { COMPANY_COLUMNS } from "../../schema/COMPANY_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";

// Fetch all companies from Rally (full refresh)
export async function getCompaniesFromRally(): Promise<Company[]> {
  logger.info("Fetching all Companies from Rally for upsert…");
  try {
    const companies = await fetchAllCompany();
    logger.info(`Fetched ${companies.length} Companies from Rally.`);
    return companies;
  } catch (error) {
    logger.error("Error fetching Companies from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// Upsert companies into [rally].[Companies] using MERGE
export async function upsertCompanies(companies: Company[]): Promise<void> {
  logger.info(
    `Starting upsert of ${companies.length} Companies into [rally].[Companies]`
  );

  const pool = await dbPool;

  // Ensure the Companies and staging tables exist
  try {
    logger.debug("Ensuring [rally].[Companies] and staging table exist");
    await ensureTableExists(pool, "rally", "Companies", COMPANY_COLUMNS);
    logger.info("[rally].[Companies] is ready");
  } catch (err) {
    logger.error("Error ensuring Companies table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const stagingFullName = "rally.Companies_Staging";
  const tvp = new sql.Table(stagingFullName);

  // Add TVP columns
  for (const col of COMPANY_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[${stagingFullName}] TVP columns: ${COMPANY_COLUMNS.map(
      (c) => c.name
    ).join(", ")}`
  );

  // Populate TVP rows
  const now = new Date();
  for (const company of companies) {
    const values = COMPANY_COLUMNS.map((col) => col.getValue(company, now));
    tvp.rows.add(...values);
  }
  logger.debug(
    `[${stagingFullName}] Populated TVP with ${tvp.rows.length} rows.`
  );

  // Bulk load into staging
  try {
    await pool.request().bulk(tvp);
    logger.info(
      `Bulk‐loaded ${companies.length} Companies into [rally].[Companies_Staging]`
    );
  } catch (bulkErr) {
    logger.error("Bulk load into staging failed:", {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });
    throw bulkErr;
  }

  // Build MERGE statement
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
    .join(",\n            ");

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

  // Execute MERGE
  try {
    await pool.request().query(mergeSql);
    logger.info(
      `Merged ${companies.length} Companies from staging into [rally].[Companies]`
    );
  } catch (mergeErr) {
    logger.error("Merge into Companies failed:", {
      error: mergeErr instanceof Error ? mergeErr.stack : mergeErr,
    });
    throw mergeErr;
  }

  // Truncate staging
  try {
    await pool.request().query(`TRUNCATE TABLE [rally].[Companies_Staging];`);
    logger.info(`Truncated [rally].[Companies_Staging]`);
  } catch (truncateErr) {
    logger.error("Truncating Companies_Staging failed:", {
      error: truncateErr instanceof Error ? truncateErr.stack : truncateErr,
    });
    throw truncateErr;
  }
}

// Delete companies that have been deleted in Rally
export async function upsertDeletedCompanies(): Promise<void> {
  logger.info("Checking for deleted Companies since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.Company);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Companies; skipping deletion step.");
    return;
  }

  try {
    const pool = await dbPool;
    const deletedCompanies: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "Company"
    );

    logger.info(
      `Found ${deletedCompanies.length} deleted Companies since last sync.`
    );
    if (deletedCompanies.length === 0) {
      logger.debug("No deleted Companies to remove.");
      return;
    }

    const oids = deletedCompanies.map((item) => item.ItemOID);
    logger.debug(`Deleted Company OIDs: ${oids.join(", ")}`);

    // Build and execute DELETE statement
    const deleteSql = `
      DELETE FROM [rally].[Companies]
      WHERE rally_object_id IN (${oids.join(", ")});
    `.trim();

    await pool.request().query(deleteSql);
    logger.info(
      `Deleted ${deletedCompanies.length} Companies from [rally].[Companies]`
    );
  } catch (err) {
    logger.error("Error upserting deleted Companies:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncCompanies(): Promise<void> {
  logger.info("Starting getAndSyncCompanies pipeline");
  await runUpsertPipeline<Company>({
    fetchFn: getCompaniesFromRally,
    upsertFn: upsertCompanies,
    deleteFn: upsertDeletedCompanies,
    itemName: SYNC_ARTIFACTS.Company,
  });
  logger.info("Completed getAndSyncCompanies pipeline");
}

// Run if executed directly
if (require.main === module) {
  getAndSyncCompanies().catch((err) => {
    logger.error("Sync companies encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
