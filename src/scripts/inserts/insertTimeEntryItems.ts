import {
  bulkInsertTimeEntryItems,
  getAndInsertTimeEntryItems,
  getTimeEntryItemsFromRally,
} from "../../artifacts/timeEntryItems/pipeline/setup";
import logger from "../logger";

export {
  bulkInsertTimeEntryItems,
  getAndInsertTimeEntryItems,
  getTimeEntryItemsFromRally,
};

if (require.main === module) {
  getAndInsertTimeEntryItems().catch((err) => {
    logger.error("Insert TimeEntryItems encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
