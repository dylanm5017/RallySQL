import {
  getAndSyncInitiatives,
  getInitiativesFromRally,
  upsertDeletedInitiatives,
  upsertInitiatives,
} from "../../artifacts/initiatives/pipeline/sync";
import logger from "../logger";

export {
  getAndSyncInitiatives,
  getInitiativesFromRally,
  upsertDeletedInitiatives,
  upsertInitiatives,
};

if (require.main === module) {
  getAndSyncInitiatives().catch((err) => {
    logger.error("Sync initiatives encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
