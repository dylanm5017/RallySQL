import { fetchAllCompany, Company } from "../apis/companies";
import { dbPool } from "../clients/dbClient";
import sql from "mssql";

// Retrieve the Companies from Rally
async function getCompaniesFromRally(): Promise<Company[]> {
  try {
    return await fetchAllCompany();
  } catch (error) {
    console.error("🚨 Error fetching Companies from Rally:", error);
    return [];
  }
}

// Log the retrieved companies (for debugging)
async function logCompanies(): Promise<void> {
  const companies = await getCompaniesFromRally();
  if (companies.length > 0) {
    console.log("Retrieved Companies from Rally:", companies);
  } else {
    console.log("No Companies found in Rally.");
  }
}

// helper to truncate any string to maxLen, or return null
function truncate(str: string | undefined, maxLen: number): string | null {
  if (!str) return null;
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

function safeString(val: any, maxLen?: number): string | null {
  if (val == null) return null;
  let s = typeof val === "string" ? val : String(val);
  // strip any embedded nulls (Tedious hates those)
  s = s.replace(/\0/g, "");
  if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
  return s;
}

export async function bulkInsertCompanies(companies: Company[]): Promise<void> {
  const pool = await dbPool;

  const tvp = new sql.Table("rally.Companies");
  tvp.columns.add("rally_object_id", sql.BigInt, { nullable: false });
  tvp.columns.add("name", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("description", sql.NVarChar(sql.MAX), { nullable: true });
  tvp.columns.add("rally_formatted_id", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("workspace", sql.BigInt, { nullable: true });
  tvp.columns.add("created_by", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("last_update_date", sql.DateTime2, { nullable: true });
  tvp.columns.add("owner", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("project", sql.BigInt, { nullable: true });
  tvp.columns.add("state", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("planned_start_date", sql.DateTime2, { nullable: true });
  tvp.columns.add("planned_end_date", sql.DateTime2, { nullable: true });
  tvp.columns.add("c_ClientPreSubContractRate", sql.Decimal(18, 2), {
    nullable: true,
  });
  tvp.columns.add("c_FixedBidRate", sql.Decimal(18, 2), { nullable: true });
  tvp.columns.add("c_HourlyRate", sql.Decimal(18, 2), { nullable: true });
  tvp.columns.add("c_MSA", sql.Bit, { nullable: true });
  tvp.columns.add("c_QuickbooksCustomerNameID", sql.NVarChar(255), {
    nullable: true,
  });
  tvp.columns.add("c_QuickbooksServices", sql.NVarChar(255), {
    nullable: true,
  });
  tvp.columns.add("c_SOWExpiration", sql.DateTime2, { nullable: true });
  tvp.columns.add("c_SprintlyBillTarget", sql.Decimal(18, 2), {
    nullable: true,
  });
  tvp.columns.add("c_TargetBillHours", sql.Decimal(18, 2), { nullable: true });
  tvp.columns.add("created_at", sql.DateTime2, { nullable: false });
  tvp.columns.add("updated_at", sql.DateTime2, { nullable: false });

  const now = new Date();
  for (const comp of companies) {
    tvp.rows.add(
      comp.ObjectID, // BigInt
      safeString(comp.Name, 255)!, // nvarchar(255) NOT NULL
      safeString(comp.Description), // nvarchar(max)
      safeString(comp.FormattedID, 255), // nvarchar(255)
      comp.Workspace ?? null, // BigInt
      safeString(comp.CreatedBy, 255), // nvarchar(255)
      comp.LastUpdateDate ?? null, // DateTime2
      safeString(comp.Owner, 255), // nvarchar(255)
      comp.Project ?? null, // BigInt
      safeString(comp.State, 255), // nvarchar(255)
      comp.PlannedStartDate ?? null, // DateTime2
      comp.PlannedEndDate ?? null, // DateTime2
      comp.c_ClientPreSubContractRate ?? null, // decimal
      comp.c_FixedBidRate ?? null, // decimal
      comp.c_HourlyRate ?? null, // decimal
      comp.c_MSA ?? null, // bit
      safeString(comp.c_QuickbooksCustomerNameID, 255), // <— number → string
      safeString(comp.c_QuickbooksServices, 255),
      comp.c_SOWExpiration ?? null,
      comp.c_SprintlyBillTarget ?? null,
      comp.c_TargetBillHours ?? null,
      now,
      now
    );
  }

  await pool.request().bulk(tvp);
  console.log(
    `✅ Bulk‐loaded ${companies.length} companies into [rally].[Companies]`
  );
}

// Entry point
async function main() {
  console.log("⏳ Fetching Companies from Rally…");
  const allCompanies = await getCompaniesFromRally();

  if (allCompanies.length === 0) {
    console.log("⚠️  No Companies found; nothing to insert.");
    return;
  }

  console.log(
    `🔎 ${allCompanies.length} Companies retrieved. Starting bulk insert…`
  );
  try {
    await bulkInsertCompanies(allCompanies);
    console.log("🎉 Done!");
    process.exit(0);
  } catch (err) {
    console.error("🚨 Bulk‐load failed:", err);
    process.exit(1);
  }
}

main();

// logCompanies(); // for debugging
