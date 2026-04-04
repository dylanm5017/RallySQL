import { dbPool } from "../../../clients/dbClient";
import { TIME_ENTRY_VALUE_COLUMNS } from "../../../schema/TIME_ENTRY_VALUE_COLUMNS";
import { ensureTableExists } from "../../../scripts/create/createTableIfNotExists";
import logger from "../../../scripts/logger";
import { bulkUpsertInChunks } from "../../../scripts/utils/dbUtils";
import type { TimeEntryValueMysqlRow } from "../types";

const TIME_ENTRY_VALUE_TABLE = "`rally`.`TimeEntryValues`";
const TIME_ENTRY_VALUE_SCHEMA = "rally";
const TIME_ENTRY_VALUE_TABLE_NAME = "TimeEntryValues";
const TIME_ENTRY_VALUE_CHUNK_SIZE = 1000;

const TIME_ENTRY_VALUE_MYSQL_COLUMNS: (keyof TimeEntryValueMysqlRow)[] = [
  "rally_object_id",
  "TimeEntryItem",
  "DateVal",
  "Hours",
  "created_at",
  "updated_at",
  "last_update_date",
  "_type",
];

function getTimeEntryValueRowValues(
  row: TimeEntryValueMysqlRow
): Array<string | number | Date | null> {
  return TIME_ENTRY_VALUE_MYSQL_COLUMNS.map((column) => row[column]);
}

export async function ensureTimeEntryValuesTable(): Promise<void> {
  const connection = await dbPool;
  await ensureTableExists(
    connection,
    TIME_ENTRY_VALUE_SCHEMA,
    TIME_ENTRY_VALUE_TABLE_NAME,
    TIME_ENTRY_VALUE_COLUMNS
  );
}

export async function writeTimeEntryValues(
  rows: TimeEntryValueMysqlRow[]
): Promise<void> {
  logger.info(
    `Starting write of ${rows.length} TimeEntryValues into ${TIME_ENTRY_VALUE_TABLE}`
  );

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.TimeEntryValues and staging table exist");
    await ensureTimeEntryValuesTable();
    logger.info("rally.TimeEntryValues is ready");
  } catch (err) {
    logger.error("Error ensuring TimeEntryValues table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!rows.length) {
    logger.info("No TimeEntryValues to insert, skipping bulk insert.");
    return;
  }

  await bulkUpsertInChunks<TimeEntryValueMysqlRow>({
    connection,
    table: TIME_ENTRY_VALUE_TABLE,
    items: rows,
    columns: TIME_ENTRY_VALUE_MYSQL_COLUMNS as string[],
    getValues: getTimeEntryValueRowValues,
    chunkSize: TIME_ENTRY_VALUE_CHUNK_SIZE,
  });
}

export async function deleteTimeEntryValuesByRallyObjectIds(
  rallyObjectIds: number[]
): Promise<void> {
  if (!rallyObjectIds.length) {
    logger.debug("No deleted TimeEntryValue OIDs to remove.");
    return;
  }

  const connection = await dbPool;
  const placeholders = rallyObjectIds.map(() => "?").join(", ");
  const deleteSql = `
      DELETE FROM \`rally\`.\`TimeEntryValues\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

  await connection.query(deleteSql, rallyObjectIds);
  logger.info(
    `Deleted ${rallyObjectIds.length} TimeEntryValues from rally.TimeEntryValues`
  );
}
