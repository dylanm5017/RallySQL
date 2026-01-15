// src/scripts/inserts/getAndInsertUsers.ts

import logger from "../logger";
import { fetchAllUsers } from "../../apis/users";
import { USER_COLUMNS } from "../../schema/USER_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../runners/insertScriptRunner";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { fetchWithRetry } from "../../apis/fetchUtils";
import { bulkUpsertInChunks } from "../utils/dbUtils";

// Retrieve the Users from Rally
export async function getUsersFromRally(): Promise<any[]> {
  logger.info("Fetching Users from Rally…");
  try {
    const users = await fetchWithRetry(() => fetchAllUsers());
    logger.info(`Fetched ${users.length} Users from Rally.`);
    return users;
  } catch (error) {
    logger.error("Error fetching Users from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

export async function bulkInsertUsers(users: any[]): Promise<void> {
  logger.info(`Starting bulk insert of ${users.length} Users into rally.Users`);

  const connection = await dbPool;

  // Ensure the Users table exists
  try {
    logger.debug("Ensuring rally.Users and staging table exist");
    await ensureTableExists(connection, "rally", "Users", USER_COLUMNS);
    logger.info("rally.Users is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Users:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!users.length) {
    logger.info("No Users to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<any>({
    connection,
    table: "`rally`.`Users`",
    columns: USER_COLUMNS.map((col) => col.name),
    getValues: (user) => USER_COLUMNS.map((col) => col.getValue(user, now)),
    items: users,
    chunkSize: 1000,
  });
}

// Kick off the pipeline with our shared helper:
export async function getAndInsertUsers(): Promise<void> {
  await runPipeline<any>({
    fetchFn: getUsersFromRally,
    insertFn: bulkInsertUsers,
    itemName: "Users",
  });
}
