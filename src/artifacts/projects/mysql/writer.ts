import { dbPool } from "../../../clients/dbClient";
import { PROJECT_COLUMNS } from "../../../schema/PROJECT_COLUMNS";
import { ensureTableExists } from "../../../scripts/create/createTableIfNotExists";
import logger from "../../../scripts/logger";
import { bulkUpsertInChunks } from "../../../scripts/utils/dbUtils";
import type { ProjectMysqlRow } from "../types";

const PROJECT_TABLE = "`rally`.`Projects`";
const PROJECT_SCHEMA = "rally";
const PROJECT_TABLE_NAME = "Projects";
const PROJECT_CHUNK_SIZE = 1000;

const PROJECT_MYSQL_COLUMNS: (keyof ProjectMysqlRow)[] = [
  "rally_object_id",
  "name",
  "created_at",
  "updated_at",
];

function getProjectRowValues(
  row: ProjectMysqlRow
): Array<string | number | Date | null> {
  return PROJECT_MYSQL_COLUMNS.map((column) => row[column]);
}

export async function ensureProjectsTable(): Promise<void> {
  const connection = await dbPool;
  await ensureTableExists(
    connection,
    PROJECT_SCHEMA,
    PROJECT_TABLE_NAME,
    PROJECT_COLUMNS
  );
}

export async function writeProjects(rows: ProjectMysqlRow[]): Promise<void> {
  logger.info(`Starting write of ${rows.length} Projects into ${PROJECT_TABLE}`);

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.Projects and staging table exist");
    await ensureProjectsTable();
    logger.info("rally.Projects is ready");
  } catch (err) {
    logger.error("Error ensuring Projects table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!rows.length) {
    logger.info("No Projects to insert, skipping bulk insert.");
    return;
  }

  await bulkUpsertInChunks<ProjectMysqlRow>({
    connection,
    table: PROJECT_TABLE,
    items: rows,
    columns: PROJECT_MYSQL_COLUMNS as string[],
    getValues: getProjectRowValues,
    chunkSize: PROJECT_CHUNK_SIZE,
  });
}

export async function deleteProjectsByRallyObjectIds(
  rallyObjectIds: number[]
): Promise<void> {
  if (!rallyObjectIds.length) {
    logger.debug("No deleted Project OIDs to remove.");
    return;
  }

  const connection = await dbPool;
  const placeholders = rallyObjectIds.map(() => "?").join(", ");
  const deleteSql = `
      DELETE FROM \`rally\`.\`Projects\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

  await connection.query(deleteSql, rallyObjectIds);
  logger.info(`Deleted ${rallyObjectIds.length} Projects from rally.Projects`);
}
