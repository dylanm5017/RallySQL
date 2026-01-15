// src/scripts/syncs/syncUsers.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
import { ensureTableExists } from "../create/createTableIfNotExists";
import { runUpsertPipeline } from "../runners/upsertScriptRunner";
import { SYNC_ARTIFACTS } from "../main";
import { DeletedItem, fetchDeletedItems } from "../../apis/deletedItems";
import { fetchUsersSinceLastSync, User } from "../../apis/users";
import { USER_COLUMNS } from "../../schema/USER_COLUMNS";
import { getLastSyncDate } from "../gets/getLastSyncDate";
import { bulkUpsertInChunks } from "../utils/dbUtils";
import { fetchWithRetry } from "../../apis/fetchUtils";

// Fetch users from Rally since last sync
export async function getUsersFromRally(): Promise<User[]> {
  logger.info("Fetching Users from Rally since last sync…");
  try {
    const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.User);
    if (!lastSyncTime) {
      logger.warn("No last sync date found for Users; returning empty list.");
      return [];
    }
    logger.debug(`Last sync date for Users: ${lastSyncTime.toISOString()}`);
    const users = await fetchWithRetry(() =>
      fetchUsersSinceLastSync(lastSyncTime)
    );
    logger.info(`Fetched ${users.length} Users from Rally.`);
    return users;
  } catch (error) {
    logger.error("Error fetching Users from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// Upsert users into rally.Users using chunked ON DUPLICATE KEY UPDATE
export async function upsertUsers(users: User[]): Promise<void> {
  logger.info(`Starting upsert of ${users.length} Users into rally.Users`);

  const connection = await dbPool;

  // Ensure the Users table exists
  try {
    logger.debug("Ensuring rally.Users and staging table exist");
    await ensureTableExists(connection, "rally", "Users", USER_COLUMNS);
    logger.info("rally.Users is ready");
  } catch (err) {
    logger.error("Error ensuring Users table exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!users.length) {
    logger.info("No Users to insert, skipping bulk insert.");
    return;
  }

  const now = new Date();

  await bulkUpsertInChunks<User>({
    connection,
    table: "`rally`.`Users`",
    columns: USER_COLUMNS.map((col) => col.name),
    getValues: (user) => USER_COLUMNS.map((col) => col.getValue(user, now)),
    items: users,
  });
}

// Delete users that have been deleted in Rally
export async function upsertDeletedUsers(): Promise<void> {
  logger.info("Checking for deleted Users since last sync…");
  const lastSyncTime = await getLastSyncDate(SYNC_ARTIFACTS.User);
  if (!lastSyncTime) {
    logger.warn("No last sync time for Users; skipping deletion step.");
    return;
  }

  try {
    const connection = await dbPool;
    const deletedUsers: DeletedItem[] = await fetchDeletedItems(
      lastSyncTime,
      "User"
    );

    logger.info(`Found ${deletedUsers.length} deleted Users since last sync.`);
    if (!deletedUsers.length) {
      logger.debug("No deleted Users to remove.");
      return;
    }

    const oids = deletedUsers.map((item) => item.ItemOID);
    logger.debug(`Deleted User OIDs: ${oids.join(", ")}`);

    // Use parameterized query for deletion
    const placeholders = oids.map(() => "?").join(", ");
    const deleteSql = `
      DELETE FROM \`rally\`.\`Users\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

    await connection.query(deleteSql, oids);
    logger.info(`Deleted ${deletedUsers.length} Users from rally.Users`);
  } catch (err) {
    logger.error("Error upserting deleted Users:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}

// Run the fetch & upsert pipeline
export async function getAndSyncUsers(): Promise<void> {
  logger.info("Starting getAndSyncUsers pipeline");
  await runUpsertPipeline<User>({
    fetchFn: getUsersFromRally,
    upsertFn: upsertUsers,
    deleteFn: upsertDeletedUsers,
    itemName: SYNC_ARTIFACTS.User,
  });
  logger.info("Completed getAndSyncUsers pipeline");
}

// Run if executed directly
if (require.main === module) {
  getAndSyncUsers().catch((err) => {
    logger.error("Sync users encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
