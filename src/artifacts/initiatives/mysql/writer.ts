import { dbPool } from "../../../clients/dbClient";
import { INITIATIVE_COLUMNS } from "../../../schema/INITIATIVE_COLUMNS";
import { ensureTableExists } from "../../../scripts/create/createTableIfNotExists";
import logger from "../../../scripts/logger";
import { bulkUpsertInChunks } from "../../../scripts/utils/dbUtils";
import type { InitiativeMysqlRow } from "../types";

const INITIATIVE_TABLE = "`rally`.`Initiatives`";
const INITIATIVE_SCHEMA = "rally";
const INITIATIVE_TABLE_NAME = "Initiatives";
const INITIATIVE_CHUNK_SIZE = 1000;

const INITIATIVE_MYSQL_COLUMNS: (keyof InitiativeMysqlRow)[] = [
  "rally_object_id",
  "name",
  "rally_formatted_id",
  "creation_date",
  "project",
  "created_by",
  "owner",
  "c_FixedBidRate",
  "c_HourlyRate",
  "c_QuickbooksCustomerNameID",
  "c_QuickbooksServices",
  "parent",
  "created_at",
  "updated_at",
  "c_VoluntarySpend",
  "state",
  "tags",
  "last_update_date",
  "_type",
];

function getInitiativeRowValues(
  row: InitiativeMysqlRow
): Array<string | number | boolean | Date | null> {
  return INITIATIVE_MYSQL_COLUMNS.map((column) => row[column]);
}

export async function ensureInitiativesTable(): Promise<void> {
  const connection = await dbPool;
  await ensureTableExists(
    connection,
    INITIATIVE_SCHEMA,
    INITIATIVE_TABLE_NAME,
    INITIATIVE_COLUMNS
  );
}

export async function writeInitiatives(
  rows: InitiativeMysqlRow[]
): Promise<void> {
  logger.info(
    `Starting write of ${rows.length} Initiatives into ${INITIATIVE_TABLE}`
  );

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.Initiatives and staging table exist");
    await ensureInitiativesTable();
    logger.info("rally.Initiatives is ready");
  } catch (err) {
    logger.error("Error ensuring Initiatives table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!rows.length) {
    logger.info("No Initiatives to insert, skipping bulk insert.");
    return;
  }

  await bulkUpsertInChunks<InitiativeMysqlRow>({
    connection,
    table: INITIATIVE_TABLE,
    items: rows,
    columns: INITIATIVE_MYSQL_COLUMNS as string[],
    getValues: getInitiativeRowValues,
    chunkSize: INITIATIVE_CHUNK_SIZE,
  });
}

export async function deleteInitiativesByRallyObjectIds(
  rallyObjectIds: number[]
): Promise<void> {
  if (!rallyObjectIds.length) {
    logger.debug("No deleted Initiative OIDs to remove.");
    return;
  }

  const connection = await dbPool;
  const placeholders = rallyObjectIds.map(() => "?").join(", ");
  const deleteSql = `
      DELETE FROM \`rally\`.\`Initiatives\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

  await connection.query(deleteSql, rallyObjectIds);
  logger.info(
    `Deleted ${rallyObjectIds.length} Initiatives from rally.Initiatives`
  );
}
