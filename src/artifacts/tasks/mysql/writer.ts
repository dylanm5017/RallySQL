import { dbPool } from "../../../clients/dbClient";
import { TASK_COLUMNS } from "../../../schema/TASK_COLUMNS";
import { ensureTableExists } from "../../../scripts/create/createTableIfNotExists";
import { bulkUpsertInChunks } from "../../../scripts/utils/dbUtils";
import logger from "../../../scripts/logger";
import type { TaskMysqlRow } from "../types";

const TASK_TABLE = "`rally`.`Tasks`";
const TASK_SCHEMA = "rally";
const TASK_TABLE_NAME = "Tasks";
const TASK_CHUNK_SIZE = 1000;

const TASK_MYSQL_COLUMNS: (keyof TaskMysqlRow)[] = [
  "rally_object_id",
  "name",
  "rally_formatted_id",
  "TimeSpent",
  "Estimate",
  "ToDo",
  "WorkProduct",
  "CreatedBy",
  "Project",
  "State",
  "Iteration",
  "c_Billable",
  "c_Meeting",
  "created_at",
  "updated_at",
  "last_update_date",
  "_type",
  "Owner",
  "tags",
];

function getTaskRowValues(
  row: TaskMysqlRow
): Array<string | number | boolean | Date | null> {
  return TASK_MYSQL_COLUMNS.map((column) => row[column]);
}

export async function ensureTasksTable(): Promise<void> {
  const connection = await dbPool;
  await ensureTableExists(connection, TASK_SCHEMA, TASK_TABLE_NAME, TASK_COLUMNS);
}

export async function writeTasks(rows: TaskMysqlRow[]): Promise<void> {
  logger.info(`Starting write of ${rows.length} Tasks into ${TASK_TABLE}`);

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.Tasks and staging table exist");
    await ensureTasksTable();
    logger.info("rally.Tasks is ready");
  } catch (err) {
    logger.error("Error ensuring Tasks table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!rows.length) {
    logger.info("No Tasks to insert, skipping bulk insert.");
    return;
  }

  await bulkUpsertInChunks<TaskMysqlRow>({
    connection,
    table: TASK_TABLE,
    items: rows,
    columns: TASK_MYSQL_COLUMNS as string[],
    getValues: getTaskRowValues,
    chunkSize: TASK_CHUNK_SIZE,
  });
}

export async function deleteTasksByRallyObjectIds(
  rallyObjectIds: number[]
): Promise<void> {
  if (!rallyObjectIds.length) {
    logger.debug("No deleted Task OIDs to remove.");
    return;
  }

  const connection = await dbPool;
  const placeholders = rallyObjectIds.map(() => "?").join(", ");
  const deleteSql = `
      DELETE FROM \`rally\`.\`Tasks\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

  await connection.query(deleteSql, rallyObjectIds);
  logger.info(`Deleted ${rallyObjectIds.length} Tasks from rally.Tasks`);
}
