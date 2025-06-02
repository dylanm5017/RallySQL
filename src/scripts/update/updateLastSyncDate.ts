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

    // MySQL uses ? for parameter placeholders
    const [result]: any = await pool.execute(
      `UPDATE \`rally\`.\`SyncMetaData\`
         SET last_sync_date = ?
       WHERE entity_type = ?`,
      [newSyncDate, type]
    );

    if (result.affectedRows > 0) {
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
