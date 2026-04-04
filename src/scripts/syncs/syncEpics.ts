import {
  getAndSyncEpics,
  getEpicsFromRally,
  upsertDeletedEpics,
  upsertEpics,
} from "../../artifacts/epics/pipeline/sync";
import logger from "../logger";

export { getAndSyncEpics, getEpicsFromRally, upsertDeletedEpics, upsertEpics };

if (require.main === module) {
  getAndSyncEpics().catch((err) => {
    logger.error("Sync epics encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
