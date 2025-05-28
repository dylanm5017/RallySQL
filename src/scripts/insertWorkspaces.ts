// src/testConnection.ts

import { fetchWorkspaces, Workspace } from "../apis/workspaces";
import { dbPool } from "../clients/dbClient";

// Retrieve the Workspaces from Rally.
async function getWorkspacesFromRally(): Promise<Workspace[]> {
  try {
    return await fetchWorkspaces();
  } catch (error) {
    console.error("🚨 Error fetching workspaces from Rally:", error);
    return [];
  }
}

// Log the retrieved workspaces. Useful for debugging.
async function logWorkspaces(): Promise<void> {
  const workspaces = await getWorkspacesFromRally();
  if (workspaces.length > 0) {
    console.log("Retrieved Workspaces from Rally:", workspaces);
  } else {
    console.log("No Workspaces found in Rally.");
  }
}

// Create Insert query for Workspaces.
// This query assumes the Workspaces table has columns: rally_object_id, name, created_at, updated_at.
async function createInsertQuery(workspace: Workspace): Promise<string> {
  const { ObjectID, Name } = workspace;
  const createdAt = new Date().toISOString(); // Use current date for created_at
  const updatedAt = new Date().toISOString(); // Use current date for updated_at

  return `
    INSERT INTO [rally].[Workspaces]
             ([rally_object_id]
             ,[name]
             ,[created_at]
             ,[updated_at])
       VALUES
             (${ObjectID},
             '${Name.replace(/'/g, "''")}',
              '${createdAt}',
              '${updatedAt}'
             )
  `;
}

// Check if Workspace Rally ObjectID already exists in the database.
async function workspaceExists(rallyObjectId: string): Promise<boolean> {
  const pool = await dbPool;
  const result = await pool.request().input("rallyObjectId", rallyObjectId)
    .query(`
      SELECT COUNT(*) AS count
      FROM [rally].[Workspaces]
      WHERE [rally_object_id] = @rallyObjectId
    `);
  return result.recordset[0].count > 0;
}

// Insert Workspaces into the database.
async function InsertWorkspaces(): Promise<void> {
  try {
    const workspaces = await getWorkspacesFromRally();
    if (workspaces.length === 0) {
      console.log("No Workspaces to insert.");
      return;
    }

    // Filter out existing workspaces to avoid duplicates
    const existingWorkspaces = await Promise.all(
      workspaces.map(
        (workspace: Workspace): Promise<boolean> =>
          workspaceExists(workspace.ObjectID)
      )
    );

    const newWorkspaces = workspaces.filter(
      (_: Workspace, index: number): boolean => !existingWorkspaces[index]
    );

    if (newWorkspaces.length === 0) {
      console.log("All Workspaces already exist in the database.");
      return;
    }

    const INSERT_WORKSPACE_QUERY = await Promise.all(
      newWorkspaces.map(createInsertQuery)
    );

    const pool = await dbPool;
    const result = await pool.request().query(`
        ${INSERT_WORKSPACE_QUERY}
      `);

    console.log("Workspaces inserted successfully:", result.rowsAffected);
    process.exit(0); // No errors, exit the process successfully
  } catch (err) {
    if (err instanceof Error) {
      console.error("🚨 Failed to insert Workspace:", err.message, err.stack);
      process.exit(1); // Exit with error code
    }
  }
}

// Function calls
//logWorkspaces();
InsertWorkspaces();
