import {
  bulkInsertInitiatives,
  getAndInsertInitiatives,
  getInitiativesFromRally,
} from "../../artifacts/initiatives/pipeline/setup";
import logger from "../logger";

export {
  bulkInsertInitiatives,
  getAndInsertInitiatives,
  getInitiativesFromRally,
};

if (require.main === module) {
  getAndInsertInitiatives().catch((err) => {
    logger.error("Insert Initiatives encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
