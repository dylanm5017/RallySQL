import { dbPool } from "../../clients/dbClient";
import { SYNC_ARTIFACTS_ARRAY } from "../main";

export const updateLastSyncDate = async (
  type: string,
  newSyncDate: Date
): Promise<boolean> => {
  const pool = await dbPool;
  try {
    // Check if the type passed in is in the SYNC_ARTIFACTS array
    if (SYNC_ARTIFACTS_ARRAY.indexOf(type) === -1) {
      console.warn(
        `Invalid EntityType: ${type}. Must be one of ${SYNC_ARTIFACTS_ARRAY.join(
          ", "
        )}`
      );
      return false;
    }

    const result = await pool
      .request()
      .input("EntityType", type)
      .input("LastSyncDate", newSyncDate)
      .query(
        `UPDATE [rally].[SyncMetaData]
                     SET last_sync_date = @LastSyncDate
                 WHERE entity_type = @EntityType`
      );

    if (result.rowsAffected[0] > 0) {
      return true;
    } else {
      console.warn(`No rows updated for EntityType: ${type}`);
      return false;
    }
  } catch (error) {
    console.error("Error updating last sync date:", error);
    return false;
  }
};
