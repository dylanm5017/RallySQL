import { fetchAllCompany, Company } from "../apis/companies";
import { COMPANY_COLUMNS } from "../schema/COMPANY_COLUMNS";
import { dbPool } from "../clients/dbClient";
import sql from "mssql";
import { runPipeline } from "./scriptRunner";

// Retrieve the Companies from Rally
export async function getCompaniesFromRally(): Promise<Company[]> {
  try {
    return await fetchAllCompany();
  } catch (error) {
    console.error("🚨 Error fetching Companies from Rally:", error);
    return [];
  }
}

export async function bulkInsertCompanies(companies: Company[]): Promise<void> {
  const pool = await dbPool;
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
    `✅ Bulk‐loaded ${companies.length} companies into [rally].[Companies]`
  );
}

// Kick off the pipeline with our shared helper:
runPipeline<Company>({
  fetchFn: getCompaniesFromRally,
  insertFn: bulkInsertCompanies,
  itemName: "Companies",
});
