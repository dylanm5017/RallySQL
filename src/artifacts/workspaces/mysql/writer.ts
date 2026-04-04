import { dbPool } from "../../../clients/dbClient";
import { WORKSPACE_COLUMNS } from "../../../schema/WORKSPACE_COLUMNS";
import { ensureTableExists } from "../../../scripts/create/createTableIfNotExists";
import logger from "../../../scripts/logger";
import { bulkUpsertInChunks } from "../../../scripts/utils/dbUtils";
import type { WorkspaceMysqlRow } from "../types";

const WORKSPACE_TABLE = "`rally`.`Workspaces`";
const WORKSPACE_SCHEMA = "rally";
const WORKSPACE_TABLE_NAME = "Workspaces";
const WORKSPACE_CHUNK_SIZE = 1000;

const WORKSPACE_MYSQL_COLUMNS: (keyof WorkspaceMysqlRow)[] = [
  "rally_object_id",
  "name",
  "created_at",
  "updated_at",
];

function getWorkspaceRowValues(
  row: WorkspaceMysqlRow
): Array<string | number | Date | null> {
  return WORKSPACE_MYSQL_COLUMNS.map((column) => row[column]);
}

export async function ensureWorkspacesTable(): Promise<void> {
  const connection = await dbPool;
  await ensureTableExists(
    connection,
    WORKSPACE_SCHEMA,
    WORKSPACE_TABLE_NAME,
    WORKSPACE_COLUMNS
  );
}

export async function writeWorkspaces(rows: WorkspaceMysqlRow[]): Promise<void> {
  logger.info(
    `Starting write of ${rows.length} Workspaces into ${WORKSPACE_TABLE}`
  );

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.Workspaces and staging table exist");
    await ensureWorkspacesTable();
    logger.info("rally.Workspaces is ready");
  } catch (err) {
    logger.error("Error ensuring Workspaces table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!rows.length) {
    logger.info("No Workspaces to insert, skipping bulk insert.");
    return;
  }

  await bulkUpsertInChunks<WorkspaceMysqlRow>({
    connection,
    table: WORKSPACE_TABLE,
    items: rows,
    columns: WORKSPACE_MYSQL_COLUMNS as string[],
    getValues: getWorkspaceRowValues,
    chunkSize: WORKSPACE_CHUNK_SIZE,
  });
}

export async function deleteWorkspacesByRallyObjectIds(
  rallyObjectIds: number[]
): Promise<void> {
  if (!rallyObjectIds.length) {
    logger.debug("No deleted Workspace OIDs to remove.");
    return;
  }

  const connection = await dbPool;
  const placeholders = rallyObjectIds.map(() => "?").join(", ");
  const deleteSql = `
      DELETE FROM \`rally\`.\`Workspaces\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

  await connection.query(deleteSql, rallyObjectIds);
  logger.info(
    `Deleted ${rallyObjectIds.length} Workspaces from rally.Workspaces`
  );
}
