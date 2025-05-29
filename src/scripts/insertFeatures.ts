import { fetchFeatures, Feature, fetchAllFeatures } from "../apis/features";
import { dbPool } from "../clients/dbClient";
import sql from "mssql";

// Retrieve the Features from Rally
async function getFeaturesFromRally(): Promise<Feature[]> {
  try {
    return await fetchAllFeatures();
  } catch (error) {
    console.error("🚨 Error fetching features from Rally:", error);
    return [];
  }
}

// Log the retrieved features (for debugging)
async function logFeatures(): Promise<void> {
  const features = await getFeaturesFromRally();
  if (features.length > 0) {
    console.log("Retrieved Features from Rally:", features);
  } else {
    console.log("No features found in Rally.");
  }
}

// Bulk insert features using a table-valued parameter
export async function bulkInsertFeatures(features: Feature[]): Promise<void> {
  const pool = await dbPool;

  // 1) Define a TVP (table-valued parameter) matching [rally].[features]
  const tvp = new sql.Table("rally.Features");
  tvp.columns.add("rally_object_id", sql.BigInt, { nullable: false });
  tvp.columns.add("name", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("description", sql.NVarChar(sql.MAX), { nullable: true });
  tvp.columns.add("rally_formatted_id", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("workspace", sql.BigInt, { nullable: true });
  tvp.columns.add("project", sql.BigInt, { nullable: true });
  tvp.columns.add("created_by", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("owner", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("planned_start_date", sql.DateTime2, { nullable: true });
  tvp.columns.add("planned_end_date", sql.DateTime2, { nullable: true });
  tvp.columns.add("quickbooks_customer_name_id", sql.NVarChar(255), {
    nullable: true,
  });
  tvp.columns.add("quickbooks_services", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("sow_expiration", sql.DateTime2, { nullable: true });
  tvp.columns.add("state", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("created_at", sql.DateTime2, { nullable: false });
  tvp.columns.add("updated_at", sql.DateTime2, { nullable: false });

  // 2) Load your data rows
  const now = new Date();
  for (const {
    ObjectID,
    Name,
    Description,
    FormattedID,
    Workspace,
    Project,
    CreatedBy,
    Owner,
    PlannedStartDate,
    PlannedEndDate,
    c_QuickbooksCustomerNameID,
    c_QuickbooksServices,
    c_SOWExpiration,
    State,
  } of features) {
    tvp.rows.add(
      ObjectID, // rally_object_id
      Name, // name
      Description ?? null, // description
      FormattedID, // rally_formatted_id
      Workspace ?? null, // workspace
      Project ?? null, // project
      CreatedBy ?? null, // created_by
      Owner ?? null, // owner
      PlannedStartDate ?? null, // planned_start_date
      PlannedEndDate ?? null, // planned_end_date
      c_QuickbooksCustomerNameID ?? null, // quickbooks_customer_name_id
      c_QuickbooksServices ?? null, // quickbooks_services
      c_SOWExpiration ?? null, // sow_expiration
      State ?? null, // state
      now, // created_at
      now // updated_at
    );
  }

  // 3) Fire the bulk operation
  await pool.request().bulk(tvp);
  console.log(
    `✅ Bulk‐loaded ${features.length} features into [rally].[features]`
  );
}

// Insert features into the database.
async function main() {
  try {
    console.log("⏳ Fetching all features from Rally…");
    const allFeatures = await getFeaturesFromRally();

    if (allFeatures.length === 0) {
      console.log("⚠️  No features found; nothing to insert.");
      return;
    }

    console.log(
      `🔎 ${allFeatures.length} features retrieved. Starting bulk insert…`
    );
    await bulkInsertFeatures(allFeatures);

    console.log("🎉 Done!");
    process.exit(0);
  } catch (err) {
    console.error("🚨 Bulk‐load failed:", err);
    process.exit(1);
  }
}

main();

// Function calls
// logFeatures();
