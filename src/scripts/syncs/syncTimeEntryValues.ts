import {
  getAndSyncTimeEntryValues,
  getTimeEntryValuesFromRally,
  upsertDeletedTimeEntryValues,
  upsertTimeEntryValues,
} from "../../artifacts/timeEntryValues/pipeline/sync";
import logger from "../logger";

export {
  getAndSyncTimeEntryValues,
  getTimeEntryValuesFromRally,
  upsertDeletedTimeEntryValues,
  upsertTimeEntryValues,
};

if (require.main === module) {
  getAndSyncTimeEntryValues().catch((err) => {
    logger.error("Sync TimeEntryValues encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
