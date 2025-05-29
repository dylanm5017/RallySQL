import { fetchAllEpics, Epic, fetchEpics } from "../apis/epics";
import { dbPool } from "../clients/dbClient";
import sql from "mssql";

// Retrieve the Epics from Rally
async function getEpicsFromRally(): Promise<Epic[]> {
  try {
    return await fetchAllEpics();
  } catch (error) {
    console.error("🚨 Error fetching epics from Rally:", error);
    return [];
  }
}

// Log the retrieved epics (for debugging)
async function logEpics(): Promise<void> {
  const epics = await getEpicsFromRally();
  if (epics.length > 0) {
    console.log("Retrieved Epics from Rally:", epics);
  } else {
    console.log("No epics found in Rally.");
  }
}

function truncate(str: string | undefined, maxLen: number): string | null {
  if (!str) return null;
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

export async function bulkInsertEpics(epics: Epic[]): Promise<void> {
  const pool = await dbPool;

  const tvp = new sql.Table("rally.Epics");
  tvp.columns.add("rally_object_id", sql.BigInt, { nullable: false });
  tvp.columns.add("name", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("description", sql.NVarChar(sql.MAX), { nullable: true });
  tvp.columns.add("rally_formatted_id", sql.NVarChar(255), { nullable: false });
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
  tvp.columns.add("c_MSA", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("c_NDA", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("c_QuickbooksCustomerNameID", sql.NVarChar(255), {
    nullable: true,
  });
  tvp.columns.add("c_QuickbooksServices", sql.NVarChar(255), {
    nullable: true,
  });
  tvp.columns.add("c_SOWExpiration", sql.DateTime2, { nullable: true });
  tvp.columns.add("c_TargetBillHours", sql.Decimal(18, 2), { nullable: true });
  tvp.columns.add("parent", sql.BigInt, { nullable: true });
  tvp.columns.add("created_at", sql.DateTime2, { nullable: false });
  tvp.columns.add("updated_at", sql.DateTime2, { nullable: false });

  const now = new Date();
  for (const epic of epics) {
    tvp.rows.add(
      epic.ObjectID, // rally_object_id
      truncate(epic.Name, 255)!, // name
      epic.Description ?? null, // description (MAX)
      truncate(epic.FormattedID, 255)!, // rally_formatted_id
      epic.Workspace ?? null, // workspace
      truncate(epic.CreatedBy, 255), // created_by
      epic.LastUpdateDate ?? null, // last_update_date
      truncate(epic.Owner, 255), // owner
      epic.Project ?? null, // project
      truncate(epic.State, 255), // state
      epic.PlannedStartDate ?? null, // planned_start_date
      epic.PlannedEndDate ?? null, // planned_end_date
      epic.c_ClientPreSubContractRate ?? null, // c_ClientPreSubContractRate
      epic.c_FixedBidRate ?? null, // c_FixedBidRate
      epic.c_HourlyRate ?? null, // c_HourlyRate
      truncate(epic.c_MSA, 255), // c_MSA
      truncate(epic.c_NDA, 255), // c_NDA
      truncate(epic.c_QuickbooksCustomerNameID, 255), // c_QuickbooksCustomerNameID
      truncate(epic.c_QuickbooksServices, 255), // c_QuickbooksServices
      epic.c_SOWExpiration ?? null, // c_SOWExpiration
      epic.c_TargetBillHours ?? null, // c_TargetBillHours
      epic.Parent ?? null, // parent
      now, // created_at
      now // updated_at
    );
  }

  await pool.request().bulk(tvp);
  console.log(`✅ Bulk‐loaded ${epics.length} epics into [rally].[Epics]`);
}

// Insert epics into the database.
async function main() {
  try {
    console.log("⏳ Fetching all epics from Rally…");
    const allEpics = await getEpicsFromRally();

    if (allEpics.length === 0) {
      console.log("⚠️  No epics found; nothing to insert.");
      return;
    }

    console.log(`🔎 ${allEpics.length} epics retrieved. Starting bulk insert…`);
    await bulkInsertEpics(allEpics);

    console.log("🎉 Done!");
    process.exit(0);
  } catch (err) {
    console.error("🚨 Bulk‐load failed:", err);
    process.exit(1);
  }
}

main();

// Function calls
//logEpics();
