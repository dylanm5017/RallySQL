// src/testConnection.ts

import { encode } from "punycode";
import { fetchProjects, Project } from "../apis/projects";
import { dbPool } from "../clients/dbClient";

// Retrieve the Projects from Rally.
async function getProjectsFromRally(): Promise<Project[]> {
  try {
    return await fetchProjects();
  } catch (error) {
    console.error("🚨 Error fetching Projects from Rally:", error);
    return [];
  }
}

// Log the retrieved Projects. Useful for debugging.
async function logProjects(): Promise<void> {
  const Projects = await getProjectsFromRally();
  if (Projects.length > 0) {
    console.log("Retrieved Projects from Rally:", Projects);
  } else {
    console.log("No Projects found in Rally.");
  }
}

// Create Insert query for Projects.
// This query assumes the Projects table has columns: rally_object_id, name, created_at, updated_at.
async function createInsertQuery(project: Project): Promise<string> {
  // Escape single‐quotes in both the ID and the Name
  const objectID = project.ObjectID.replace(/'/g, "''");
  const name = project.Name.replace(/'/g, "''");
  const now = new Date().toISOString();

  return `
INSERT INTO [rally].[Projects]
            ([rally_object_id]
            ,[name]
            ,[created_at]
            ,[updated_at])
VALUES
            ('${objectID}',
             '${name}',
             '${now}',
             '${now}');
`;
}

// Check if Workspace Rally ObjectID already exists in the database.
async function workspaceExists(rallyObjectId: string): Promise<boolean> {
  const pool = await dbPool;
  const result = await pool.request().input("rallyObjectId", rallyObjectId)
    .query(`
      SELECT COUNT(*) AS count
      FROM [rally].[Projects]
      WHERE [rally_object_id] = @rallyObjectId
    `);
  return result.recordset[0].count > 0;
}

// Insert Projects into the database.
async function InsertProjects(): Promise<void> {
  try {
    const Projects = await getProjectsFromRally();
    if (Projects.length === 0) {
      console.log("No Projects to insert.");
      return;
    }

    // Filter out existing Projects to avoid duplicates
    const existingProjects = await Promise.all(
      Projects.map(
        (project: Project): Promise<boolean> =>
          workspaceExists(project.ObjectID)
      )
    );

    const newProjects = Projects.filter(
      (_: Project, index: number): boolean => !existingProjects[index]
    );

    if (newProjects.length === 0) {
      console.log("All Projects already exist in the database.");
      return;
    }

    const INSERT_PROJECT_QUERY = await Promise.all(
      newProjects.map(createInsertQuery)
    );

    const queries = await Promise.all(newProjects.map(createInsertQuery));

    // Contains all the insert queries for Projects
    const batchSql = queries.join("\n");

    const pool = await dbPool;
    const result = await pool.request().query(batchSql);

    console.log("Projects inserted successfully:", result.rowsAffected);
    process.exit(0); // No errors, exit the process successfully
  } catch (err) {
    if (err instanceof Error) {
      console.error("🚨 Failed to insert Workspace:", err.message, err.stack);
      process.exit(1); // Exit with error code
    }
  }
}

// Function calls
//logProjects();
InsertProjects();
