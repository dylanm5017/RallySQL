// src/testConnection.ts

import { fetchProjects, Project } from "../apis/projects";
import { dbPool } from "../clients/dbClient";
import sql from "mssql";


// 1) Pull Projects out of Rally
async function getProjectsFromRally(): Promise<Project[]> {
  try {
    return await fetchProjects();
  } catch (error) {
    console.error("🚨 Error fetching Projects from Rally:", error);
    return [];
  }
}

// Log the retrieved Stories. Useful for debugging.
async function logStories(): Promise<void> {
  const Stories = await getProjectsFromRally();
  if (Stories.length > 0) {
    console.log("Retrieved Stories from Rally:", Stories);
  } else {
    console.log("No Stories found in Rally.");
  }
}

// 2) Bulk‐insert via TVP
export async function bulkInsertProjects(projects: Project[]): Promise<void> {
  const pool = await dbPool;

  // Define a TVP matching [rally].[Projects]
  // ObjectID is treated as NVARCHAR(255); adjust if numeric.
  const tvp = new sql.Table("rally.Projects");
  tvp.columns.add("rally_object_id", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("name", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("created_at", sql.DateTime2, { nullable: false });
  tvp.columns.add("updated_at", sql.DateTime2, { nullable: false });

  // Load rows into the TVP
  const now = new Date();
  for (const { ObjectID, Name } of projects) {
    // escape-ing is handled by TVP; no manual replace needed
    tvp.rows.add(
      ObjectID, // as NVARCHAR(50)
      Name, // as NVARCHAR(255)
      now, // datetime2
      now // datetime2
    );
  }

  // Fire the bulk operation
  await pool.request().bulk(tvp);
  console.log(
    `✅ Bulk‐loaded ${projects.length} new projects into [rally].[Projects]`
  );
}

// 3) Kick it all off, skipping the empty‐set case
async function main() {
  console.log("⏳ Fetching Projects from Rally…");
  const allProjects = await getProjectsFromRally();

  if (allProjects.length === 0) {
    console.log("⚠️  No Projects found; nothing to insert.");
    return;
  }

  console.log(
    `🔎 ${allProjects.length} Projects retrieved. Starting bulk insert…`
  );
  try {
    await bulkInsertProjects(allProjects);
    console.log("🎉 Done!");
    process.exit(0);
  } catch (err) {
    console.error("🚨 Bulk‐load failed:", err);
    process.exit(1);
  }
}

main();


// Debugging: log the retrieved Projects
//logStories();