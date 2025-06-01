import { fetchAllCompany, Company } from "../../apis/companies";
import { COMPANY_COLUMNS } from "../../schema/COMPANY_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";

// Retrieve the Companies from Rally
export async function getCompaniesFromRally(): Promise<Company[]> {
  try {
    return await fetchAllCompany();
  } catch (error) {
    console.error("Error fetching Companies from Rally:", error);
    return [];
  }
}

export async function bulkInsertCompanies(companies: Company[]): Promise<void> {
  const pool = await dbPool;

  // Ensure the Companies table exists
  await ensureTableExists(pool, "rally", "Companies", COMPANY_COLUMNS);

  const tvp = new sql.Table("rally.Companies");

  for (const col of COMPANY_COLUMNS) {
    tvp.columns.add(col.name, col.type, col.options);
  }

  const now = new Date();
  for (const comp of companies) {
    const values = COMPANY_COLUMNS.map((col) => col.getValue(comp, now));
    tvp.rows.add(...values);
  }

  await pool.request().bulk(tvp);
  console.log(
    `Bulk‐loaded ${companies.length} companies into [rally].[Companies]`
  );
}

export async function getAndInsertCompanies(): Promise<void> {
  // Kick off the pipeline with our shared helper:
  await runPipeline<Company>({
    fetchFn: getCompaniesFromRally,
    insertFn: bulkInsertCompanies,
    itemName: "Companies",
  });
}
