import { fetchAllStories, fetchStories, Story } from "../apis/stories";
import { dbPool } from "../clients/dbClient";
import sql from "mssql";

// Retrieve the Stories from Rally.
async function getStoriesFromRally(): Promise<Story[]> {
  try {
    return await fetchAllStories();
  } catch (error) {
    console.error("🚨 Error fetching Stories from Rally:", error);
    return [];
  }
}

// Log the retrieved Stories. Useful for debugging.
async function logStories(): Promise<void> {
  const Stories = await getStoriesFromRally();
  if (Stories.length > 0) {
    console.log("Retrieved Stories from Rally:", Stories);
  } else {
    console.log("No Stories found in Rally.");
  }
}

export async function bulkInsertStories(stories: Story[]): Promise<void> {
  const pool = await dbPool;

  // 1) Define a TVP (table‐valued parameter) matching [rally].[Stories]
  const tvp = new sql.Table("rally.Stories");
  tvp.columns.add("rally_object_id", sql.BigInt, { nullable: false });
  tvp.columns.add("name", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("_type", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("rally_formatted_id", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("created_at", sql.DateTime2, {
    nullable: false,
  });
  tvp.columns.add("updated_at", sql.DateTime2, {
    nullable: false,
  });

  // 2) Load your data rows
  const now = new Date();
  for (const { ObjectID, Name, _type, FormattedID } of stories) {
    tvp.rows.add(
      ObjectID, // bigint
      Name, // nvarchar(255)
      _type, // nvarchar(255)
      FormattedID,
      now, // datetime2(3)
      now // datetime2(3)
    );
  }

  // 3) Fire the bulk operation
  await pool.request().bulk(tvp);
  console.log(
    `✅ Bulk‐loaded ${stories.length} stories into [rally].[Stories]`
  );
}

// Insert Stories into the database.
async function main() {
  try {
    console.log("⏳ Fetching all stories from Rally…");
    const allStories = await getStoriesFromRally();

    if (allStories.length === 0) {
      console.log("⚠️  No stories found; nothing to insert.");
      return;
    }

    console.log(
      `🔎 ${allStories.length} stories retrieved. Starting bulk insert…`
    );
    await bulkInsertStories(allStories);

    console.log("🎉 Done!");
    process.exit(0);
  } catch (err) {
    console.error("🚨 Bulk‐load failed:", err);
    process.exit(1);
  }
}

main();

// Function calls
//logStories();
//InsertStories();
