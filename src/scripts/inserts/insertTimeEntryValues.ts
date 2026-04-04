import {
  bulkInsertTimeEntryValues,
  getAndInsertTimeEntryValues,
  getTimeEntryValuesFromRally,
} from "../../artifacts/timeEntryValues/pipeline/setup";
import logger from "../logger";

export {
  bulkInsertTimeEntryValues,
  getAndInsertTimeEntryValues,
  getTimeEntryValuesFromRally,
};

if (require.main === module) {
  getAndInsertTimeEntryValues().catch((err) => {
    logger.error("Insert TimeEntryValues encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
