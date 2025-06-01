import { dbPool } from "../../clients/dbClient";
import { SYNC_ARTIFACTS_ARRAY } from "../main";

export const getLastSyncDate = async (type: string): Promise<Date | null> => {
  const pool = await dbPool;
  try {
    // Check if the type passed in is in the SYNC_ARTIFACTS array
    if (SYNC_ARTIFACTS_ARRAY.indexOf(type) === -1) {
      console.warn(
        `Invalid EntityType: ${type}. Must be one of ${SYNC_ARTIFACTS_ARRAY.join(
          ", "
        )}`
      );
      return null;
    }

    const result = await pool
      .request()
      .input("EntityType", type)
      .query(
        `SELECT last_sync_date
           FROM [rally].[SyncMetaData]
          WHERE entity_type = @EntityType`
      );

    if (result.recordset.length > 0) {
      // Note: the column comes back as `last_sync_date`
      const rawDate = result.recordset[0].last_sync_date;
      return rawDate ? new Date(rawDate) : null;
    } else {
      console.warn(`No sync date found for EntityType: ${type}`);
      return null;
    }
  } catch (error) {
    console.error("Error fetching last sync date:", error);
    return null;
  }
};
