import { dbPool } from "../../../clients/dbClient";
import { COMPANY_COLUMNS } from "../../../schema/COMPANY_COLUMNS";
import { ensureTableExists } from "../../../scripts/create/createTableIfNotExists";
import logger from "../../../scripts/logger";
import { bulkUpsertInChunks } from "../../../scripts/utils/dbUtils";
import type { CompanyMysqlRow } from "../types";

const COMPANY_TABLE = "`rally`.`Companies`";
const COMPANY_SCHEMA = "rally";
const COMPANY_TABLE_NAME = "Companies";
const COMPANY_CHUNK_SIZE = 1000;

const COMPANY_MYSQL_COLUMNS: (keyof CompanyMysqlRow)[] = [
  "rally_object_id",
  "name",
  "_type",
  "description",
  "rally_formatted_id",
  "workspace",
  "created_by",
  "last_update_date",
  "owner",
  "project",
  "state",
  "planned_start_date",
  "planned_end_date",
  "c_ClientPreSubContractRate",
  "c_FixedBidRate",
  "c_HourlyRate",
  "c_MSA",
  "c_QuickbooksCustomerNameID",
  "c_QuickbooksServices",
  "c_SOWExpiration",
  "c_SprintlyBillTarget",
  "c_TargetBillHours",
  "created_at",
  "updated_at",
  "c_VoluntarySpend",
];

function getCompanyRowValues(
  row: CompanyMysqlRow
): Array<string | number | boolean | Date | null> {
  return COMPANY_MYSQL_COLUMNS.map((column) => row[column]);
}

export async function ensureCompaniesTable(): Promise<void> {
  const connection = await dbPool;
  await ensureTableExists(
    connection,
    COMPANY_SCHEMA,
    COMPANY_TABLE_NAME,
    COMPANY_COLUMNS
  );
}

export async function writeCompanies(rows: CompanyMysqlRow[]): Promise<void> {
  logger.info(`Starting write of ${rows.length} Companies into ${COMPANY_TABLE}`);

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.Companies and staging table exist");
    await ensureCompaniesTable();
    logger.info("rally.Companies is ready");
  } catch (err) {
    logger.error("Error ensuring Companies table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!rows.length) {
    logger.info("No Companies to insert, skipping bulk insert.");
    return;
  }

  await bulkUpsertInChunks<CompanyMysqlRow>({
    connection,
    table: COMPANY_TABLE,
    items: rows,
    columns: COMPANY_MYSQL_COLUMNS as string[],
    getValues: getCompanyRowValues,
    chunkSize: COMPANY_CHUNK_SIZE,
  });
}

export async function deleteCompaniesByRallyObjectIds(
  rallyObjectIds: number[]
): Promise<void> {
  if (!rallyObjectIds.length) {
    logger.debug("No deleted Company OIDs to remove.");
    return;
  }

  const connection = await dbPool;
  const placeholders = rallyObjectIds.map(() => "?").join(", ");
  const deleteSql = `
      DELETE FROM \`rally\`.\`Companies\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

  await connection.query(deleteSql, rallyObjectIds);
  logger.info(`Deleted ${rallyObjectIds.length} Companies from rally.Companies`);
}
