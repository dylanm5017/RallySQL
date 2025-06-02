import { dbPool } from "../../clients/dbClient";
import logger from "../logger";

import { SYNC_ARTIFACTS_ARRAY } from "../main";

export const getLastSyncDate = async (type: string): Promise<Date | null> => {
  const pool = await dbPool;
  logger.debug(`getLastSyncDate called with type="${type}"`);

  try {
    // Validate entity type
    if (!SYNC_ARTIFACTS_ARRAY.includes(type)) {
      logger.warn(
        `Invalid EntityType: ${type}. Must be one of ${SYNC_ARTIFACTS_ARRAY.join(
          ", "
        )}`
      );
      return null;
    }

    logger.info(`Querying last sync date for EntityType="${type}"`);
    // MySQL2 uses ? for parameters
    const [rows]: any = await pool.execute(
      `SELECT last_sync_date
         FROM \`rally\`.\`SyncMetaData\`
        WHERE entity_type = ?`,
      [type]
    );

    if (rows.length > 0) {
      const rawDate = rows[0].last_sync_date;
      const parsed = rawDate ? new Date(rawDate) : null;
      logger.info(
        `Retrieved last sync date for "${type}": ${
          parsed ? parsed.toISOString() : "NULL"
        }`
      );
      return parsed;
    } else {
      logger.warn(`No sync date found for EntityType="${type}"`);
      return null;
    }
  } catch (error) {
    logger.error("Error fetching last sync date:", {
      error: error instanceof Error ? error.stack : error,
    });
    return null;
  }
};
