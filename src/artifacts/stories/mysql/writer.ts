import { dbPool } from "../../../clients/dbClient";
import { STORY_COLUMNS } from "../../../schema/STORY_COLUMNS";
import { ensureTableExists } from "../../../scripts/create/createTableIfNotExists";
import { bulkUpsertInChunks } from "../../../scripts/utils/dbUtils";
import logger from "../../../scripts/logger";
import type { StoryMysqlRow } from "../types";

const STORY_TABLE = "`rally`.`Stories`";
const STORY_SCHEMA = "rally";
const STORY_TABLE_NAME = "Stories";
const STORY_CHUNK_SIZE = 1000;

const STORY_MYSQL_COLUMNS: (keyof StoryMysqlRow)[] = [
  "rally_object_id",
  "name",
  "_type",
  "rally_formatted_id",
  "created_at",
  "updated_at",
  "UnifiedParent",
  "project",
  "last_update_date",
  "tags",
  "Iteration",
  "Owner",
];

function getStoryRowValues(row: StoryMysqlRow): Array<string | number | Date | null> {
  return STORY_MYSQL_COLUMNS.map((column) => row[column]);
}

export async function ensureStoriesTable(): Promise<void> {
  const connection = await dbPool;
  await ensureTableExists(
    connection,
    STORY_SCHEMA,
    STORY_TABLE_NAME,
    STORY_COLUMNS
  );
}

export async function writeStories(rows: StoryMysqlRow[]): Promise<void> {
  logger.info(`Starting write of ${rows.length} Stories into ${STORY_TABLE}`);

  const connection = await dbPool;

  try {
    logger.debug("Ensuring rally.Stories and staging table exist");
    await ensureStoriesTable();
    logger.info("rally.Stories is ready");
  } catch (err) {
    logger.error("Error ensuring Stories table or staging exists:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  if (!rows.length) {
    logger.info("No Stories to insert, skipping bulk insert.");
    return;
  }

  await bulkUpsertInChunks<StoryMysqlRow>({
    connection,
    table: STORY_TABLE,
    items: rows,
    columns: STORY_MYSQL_COLUMNS as string[],
    getValues: getStoryRowValues,
    chunkSize: STORY_CHUNK_SIZE,
  });
}

export async function deleteStoriesByRallyObjectIds(
  rallyObjectIds: number[]
): Promise<void> {
  if (!rallyObjectIds.length) {
    logger.debug("No deleted Story OIDs to remove.");
    return;
  }

  const connection = await dbPool;
  const placeholders = rallyObjectIds.map(() => "?").join(", ");
  const deleteSql = `
      DELETE FROM \`rally\`.\`Stories\`
      WHERE rally_object_id IN (${placeholders});
    `.trim();

  await connection.query(deleteSql, rallyObjectIds);
  logger.info(`Deleted ${rallyObjectIds.length} Stories from rally.Stories`);
}
