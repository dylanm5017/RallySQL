import {
  bulkInsertFeatures,
  getAndInsertFeatures,
  getFeaturesFromRally,
} from "../../artifacts/features/pipeline/setup";
import logger from "../logger";

export { bulkInsertFeatures, getAndInsertFeatures, getFeaturesFromRally };

if (require.main === module) {
  getAndInsertFeatures().catch((err) => {
    logger.error("Insert Features encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
