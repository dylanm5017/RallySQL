import { fetchStories, Story } from "../apis/stories";
import { dbPool } from "../clients/dbClient";

// Retrieve the Stories from Rally.
async function getStoriesFromRally(): Promise<Story[]> {
  try {
    return await fetchStories();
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

// Create Insert query for Stories.
// This query assumes the Stories table has columns: rally_object_id, name, created_at, updated_at.
async function createInsertQuery(story: Story): Promise<string> {
  // Escape single‐quotes in both the ID and the Name
  const { ObjectID, Name, _type } = story;
  const now = new Date().toISOString();

  return `
INSERT INTO [rally].[Stories]
            ([rally_object_id]
            ,[name]
            ,[_type]
            ,[created_at]
            ,[updated_at])
VALUES
            ('${ObjectID}',
             '${Name}',
             '${_type}',
             '${now}',
             '${now}');
`;
}

// Check if Story Rally ObjectID already exists in the database.
async function storyExists(rallyObjectId: number): Promise<boolean> {
  const pool = await dbPool;
  const result = await pool.request().input("rallyObjectId", rallyObjectId)
    .query(`
      SELECT COUNT(*) AS count
      FROM [rally].[Stories]
      WHERE [rally_object_id] = @rallyObjectId
    `);
  return result.recordset[0].count > 0;
}

// Insert Stories into the database.
async function InsertStories(): Promise<void> {
  try {
    const Stories = await getStoriesFromRally();
    if (Stories.length === 0) {
      console.log("No Stories to insert.");
      return;
    }

    // Filter out existing Stories to avoid duplicates
    const existingStories = await Promise.all(
      Stories.map(
        (story: Story): Promise<boolean> => storyExists(story.ObjectID)
      )
    );

    const newStories = Stories.filter(
      (_: Story, index: number): boolean => !existingStories[index]
    );

    if (newStories.length === 0) {
      console.log("All Stories already exist in the database.");
      return;
    }

    const queries = await Promise.all(newStories.map(createInsertQuery));

    // Contains all the insert queries for Stories
    const batchSql = queries.join("\n");

    const pool = await dbPool;
    const result = await pool.request().query(batchSql);

    console.log("Stories inserted successfully:", result.rowsAffected);
    process.exit(0); // No errors, exit the process successfully
  } catch (err) {
    if (err instanceof Error) {
      console.error("🚨 Failed to insert Story:", err.message, err.stack);
      process.exit(1); // Exit with error code
    }
  }
}

// Function calls
//logStories();
InsertStories();
