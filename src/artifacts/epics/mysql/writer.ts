import { dbPool } from "../../../clients/dbClient";
import { EPIC_COLUMNS } from "../../../schema/EPIC_COLUMNS";
import { ensureTableExists } from "../../../scripts/create/createTableIfNotExists";
import logger from "../../../scripts/logger";
import { bulkUpsertInChunks } from "../../../scripts/utils/dbUtils";
import type { EpicMysqlRow } from "../types";

const EPIC_TABLE = "`rally`.`Epics`";
const EPIC_SCHEMA = "rally";
const EPIC_TABLE_NAME = "Epics";
const EPIC_CHUNK_SIZE = 1000;

const EPIC_MYSQL_COLUMNS: (keyof EpicMysqlRow)[] = [
  "rally_object_id",
  "name",
  "description",
  "rally_formatted_id",
  "workspace",
  "project",
  "created_by",
  "owner",
  "planned_start_date",
  "planned_end_date",
  "c_ClientPreSubContractRate",
  "c_FixedBidRate",
  "c_HourlyRate",
  "c_MSA",
  "c_NDA",
  "c_QuickbooksCustomerNameID",
  "c_QuickbooksServices",
  "c_SOWExpiration",
  "c_TargetBillHours",
  "parent",
  "created_at",
  "updated_at",
  "last_update_date",
  "_type",
  "tags",
];

function getEpicRowValues(
  row: EpicMysqlRow
): Array<string | number | Date | null> {
  return EPIC_MYSQL_COLUMNS.map((column) => row[column]);
}

export async function ensureEpicsTable(): Promise<void> {
  const connection = await dbPool;
  await ensureTableExists(connection, EPIC_SCHEMA, EPIC_TABLE_NAME, EPIC_COLUMNS);
}

export async function writeEpics(rows: EpicMysqlRow[]): Promise<void> {
  logger.info(`Starting write of ${rows.length} Epics into ${EPIC_TABLE}`);

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.Epics and staging table exist");
    await ensureEpicsTable();
    logger.info("rally.Epics is ready");
  } catch (err) {
    logger.error("Error ensuring Epics table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!rows.length) {
    logger.info("No Epics to insert, skipping bulk insert.");
    return;
  }

  await bulkUpsertInChunks<EpicMysqlRow>({
    connection,
    table: EPIC_TABLE,
    items: rows,
    columns: EPIC_MYSQL_COLUMNS as string[],
    getValues: getEpicRowValues,
    chunkSize: EPIC_CHUNK_SIZE,
  });
}

export async function deleteEpicsByRallyObjectIds(
  rallyObjectIds: number[]
): Promise<void> {
  if (!rallyObjectIds.length) {
    logger.debug("No deleted Epic OIDs to remove.");
    return;
  }

  const connection = await dbPool;
  const placeholders = rallyObjectIds.map(() => "?").join(", ");
  const deleteSql = `
      DELETE FROM \`rally\`.\`Epics\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

  await connection.query(deleteSql, rallyObjectIds);
  logger.info(`Deleted ${rallyObjectIds.length} Epics from rally.Epics`);
}
