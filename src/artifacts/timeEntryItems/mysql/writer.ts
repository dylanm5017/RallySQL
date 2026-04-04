import { dbPool } from "../../../clients/dbClient";
import { TIME_ENTRY_ITEM_COLUMNS } from "../../../schema/TIME_ENTRY_ITEM_COLUMNS";
import { ensureTableExists } from "../../../scripts/create/createTableIfNotExists";
import logger from "../../../scripts/logger";
import { bulkUpsertInChunks } from "../../../scripts/utils/dbUtils";
import type { TimeEntryItemMysqlRow } from "../types";

const TIME_ENTRY_ITEM_TABLE = "`rally`.`TimeEntryItems`";
const TIME_ENTRY_ITEM_SCHEMA = "rally";
const TIME_ENTRY_ITEM_TABLE_NAME = "TimeEntryItems";
const TIME_ENTRY_ITEM_CHUNK_SIZE = 1000;

const TIME_ENTRY_ITEM_MYSQL_COLUMNS: (keyof TimeEntryItemMysqlRow)[] = [
  "rally_object_id",
  "User",
  "WorkProduct",
  "Task",
  "Project",
  "WeekStartDate",
  "created_at",
  "updated_at",
  "last_update_date",
  "_type",
];

function getTimeEntryItemRowValues(
  row: TimeEntryItemMysqlRow
): Array<string | number | Date | null> {
  return TIME_ENTRY_ITEM_MYSQL_COLUMNS.map((column) => row[column]);
}

export async function ensureTimeEntryItemsTable(): Promise<void> {
  const connection = await dbPool;
  await ensureTableExists(
    connection,
    TIME_ENTRY_ITEM_SCHEMA,
    TIME_ENTRY_ITEM_TABLE_NAME,
    TIME_ENTRY_ITEM_COLUMNS
  );
}

export async function writeTimeEntryItems(
  rows: TimeEntryItemMysqlRow[]
): Promise<void> {
  logger.info(
    `Starting write of ${rows.length} TimeEntryItems into ${TIME_ENTRY_ITEM_TABLE}`
  );

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.TimeEntryItems and staging table exist");
    await ensureTimeEntryItemsTable();
    logger.info("rally.TimeEntryItems is ready");
  } catch (err) {
    logger.error("Error ensuring TimeEntryItems table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!rows.length) {
    logger.info("No TimeEntryItems to insert, skipping bulk insert.");
    return;
  }

  await bulkUpsertInChunks<TimeEntryItemMysqlRow>({
    connection,
    table: TIME_ENTRY_ITEM_TABLE,
    items: rows,
    columns: TIME_ENTRY_ITEM_MYSQL_COLUMNS as string[],
    getValues: getTimeEntryItemRowValues,
    chunkSize: TIME_ENTRY_ITEM_CHUNK_SIZE,
  });
}

export async function deleteTimeEntryItemsByRallyObjectIds(
  rallyObjectIds: number[]
): Promise<void> {
  if (!rallyObjectIds.length) {
    logger.debug("No deleted TimeEntryItem OIDs to remove.");
    return;
  }

  const connection = await dbPool;
  const placeholders = rallyObjectIds.map(() => "?").join(", ");
  const deleteSql = `
      DELETE FROM \`rally\`.\`TimeEntryItems\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

  await connection.query(deleteSql, rallyObjectIds);
  logger.info(
    `Deleted ${rallyObjectIds.length} TimeEntryItems from rally.TimeEntryItems`
  );
}
