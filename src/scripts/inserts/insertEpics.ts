import {
  bulkInsertEpics,
  getAndInsertEpics,
  getEpicsFromRally,
} from "../../artifacts/epics/pipeline/setup";
import logger from "../logger";

export { bulkInsertEpics, getAndInsertEpics, getEpicsFromRally };

if (require.main === module) {
  getAndInsertEpics().catch((err) => {
    logger.error("Insert Epics encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
