import { fetchWorkspaces, Workspace } from "../apis/workspaces";
import { dbPool } from "../clients/dbClient";
import sql from "mssql";

// Retrieve the Workspaces from Rally.
async function getWorkspacesFromRally(): Promise<Workspace[]> {
  try {
    return await fetchWorkspaces();
  } catch (error) {
    console.error("🚨 Error fetching Workspaces from Rally:", error);
    return [];
  }
}

// Log the retrieved Workspaces. Useful for debugging.
async function logStories(): Promise<void> {
  const Stories = await getWorkspacesFromRally();
  if (Stories.length > 0) {
    console.log("Retrieved Stories from Rally:", Stories);
  } else {
    console.log("No Stories found in Rally.");
  }
}

// Bulk‐insert via TVP
export async function bulkInsertWorkspaces(
  workspaces: Workspace[]
): Promise<void> {
  const pool = await dbPool;

  // 1) Define a TVP matching [rally].[Workspaces]
  const tvp = new sql.Table("rally.Workspaces");
  tvp.columns.add("rally_object_id", sql.BigInt, { nullable: false });
  tvp.columns.add("name", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("created_at", sql.DateTime2, { nullable: false });
  tvp.columns.add("updated_at", sql.DateTime2, { nullable: false });

  // 2) Load rows
  const now = new Date();
  for (const { ObjectID, Name } of workspaces) {
    tvp.rows.add(
      ObjectID, // BigInt
      Name, // string
      now, // datetime2
      now // datetime2
    );
  }

  // 3) Fire the bulk operation
  await pool.request().bulk(tvp);
  console.log(
    `✅ Bulk‐loaded ${workspaces.length} workspaces into [rally].[Workspaces]`
  );
}

// Entry point
async function main() {
  console.log("⏳ Fetching Workspaces from Rally…");
  const allWorkspaces = await getWorkspacesFromRally();

  if (allWorkspaces.length === 0) {
    console.log("⚠️  No Workspaces found; nothing to insert.");
    return;
  }

  console.log(
    `🔎 ${allWorkspaces.length} Workspaces retrieved. Starting bulk insert…`
  );
  try {
    await bulkInsertWorkspaces(allWorkspaces);
    console.log("🎉 Done!");
    process.exit(0);
  } catch (err) {
    console.error("🚨 Bulk‐load failed:", err);
    process.exit(1);
  }
}

main();

// Used for debugging purposes
// logStories();
