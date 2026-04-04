import { dbPool } from "../../../clients/dbClient";
import { FEATURE_COLUMNS } from "../../../schema/FEATURE_COLUMNS";
import { ensureTableExists } from "../../../scripts/create/createTableIfNotExists";
import logger from "../../../scripts/logger";
import { bulkUpsertInChunks } from "../../../scripts/utils/dbUtils";
import type { FeatureMysqlRow } from "../types";

const FEATURE_TABLE = "`rally`.`Features`";
const FEATURE_SCHEMA = "rally";
const FEATURE_TABLE_NAME = "Features";
const FEATURE_CHUNK_SIZE = 1000;

const FEATURE_MYSQL_COLUMNS: (keyof FeatureMysqlRow)[] = [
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
  "quickbooks_customer_name_id",
  "quickbooks_services",
  "sow_expiration",
  "state",
  "created_at",
  "updated_at",
  "parent",
  "last_update_date",
  "_type",
  "tags",
];

function getFeatureRowValues(
  row: FeatureMysqlRow
): Array<string | number | Date | null> {
  return FEATURE_MYSQL_COLUMNS.map((column) => row[column]);
}

export async function ensureFeaturesTable(): Promise<void> {
  const connection = await dbPool;
  await ensureTableExists(
    connection,
    FEATURE_SCHEMA,
    FEATURE_TABLE_NAME,
    FEATURE_COLUMNS
  );
}

export async function writeFeatures(rows: FeatureMysqlRow[]): Promise<void> {
  logger.info(`Starting write of ${rows.length} Features into ${FEATURE_TABLE}`);

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.Features and staging table exist");
    await ensureFeaturesTable();
    logger.info("rally.Features is ready");
  } catch (err) {
    logger.error("Error ensuring Features table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!rows.length) {
    logger.info("No Features to insert, skipping bulk insert.");
    return;
  }

  await bulkUpsertInChunks<FeatureMysqlRow>({
    connection,
    table: FEATURE_TABLE,
    items: rows,
    columns: FEATURE_MYSQL_COLUMNS as string[],
    getValues: getFeatureRowValues,
    chunkSize: FEATURE_CHUNK_SIZE,
  });
}

export async function deleteFeaturesByRallyObjectIds(
  rallyObjectIds: number[]
): Promise<void> {
  if (!rallyObjectIds.length) {
    logger.debug("No deleted Feature OIDs to remove.");
    return;
  }

  const connection = await dbPool;
  const placeholders = rallyObjectIds.map(() => "?").join(", ");
  const deleteSql = `
      DELETE FROM \`rally\`.\`Features\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

  await connection.query(deleteSql, rallyObjectIds);
  logger.info(`Deleted ${rallyObjectIds.length} Features from rally.Features`);
}
