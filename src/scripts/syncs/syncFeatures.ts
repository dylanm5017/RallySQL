import {
  getAndSyncFeatures,
  getFeaturesFromRally,
  upsertDeletedFeatures,
  upsertFeatures,
} from "../../artifacts/features/pipeline/sync";
import logger from "../logger";

export {
  getAndSyncFeatures,
  getFeaturesFromRally,
  upsertDeletedFeatures,
  upsertFeatures,
};

if (require.main === module) {
  getAndSyncFeatures().catch((err) => {
    logger.error("Sync features encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
