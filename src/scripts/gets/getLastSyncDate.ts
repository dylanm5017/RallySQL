// src/scripts/utils/getLastSyncDate.ts

import logger from "../logger";
import { dbPool } from "../../clients/dbClient";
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
    const result = await pool
      .request()
      .input("EntityType", type)
      .query(
        `SELECT last_sync_date
           FROM [rally].[SyncMetaData]
          WHERE entity_type = @EntityType`
      );

    if (result.recordset.length > 0) {
      const rawDate = result.recordset[0].last_sync_date;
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
