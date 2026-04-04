import {
  getAndSyncTimeEntryItems,
  getTimeEntryItemsFromRally,
  upsertDeletedTimeEntryItems,
  upsertTimeEntryItems,
} from "../../artifacts/timeEntryItems/pipeline/sync";
import logger from "../logger";

export {
  getAndSyncTimeEntryItems,
  getTimeEntryItemsFromRally,
  upsertDeletedTimeEntryItems,
  upsertTimeEntryItems,
};

if (require.main === module) {
  getAndSyncTimeEntryItems().catch((err) => {
    logger.error("Sync TimeEntryItems encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
