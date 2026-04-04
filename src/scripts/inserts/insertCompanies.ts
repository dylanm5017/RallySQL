import {
  bulkInsertCompanies,
  getAndInsertCompanies,
  getCompaniesFromRally,
} from "../../artifacts/companies/pipeline/setup";
import logger from "../logger";

export { bulkInsertCompanies, getAndInsertCompanies, getCompaniesFromRally };

if (require.main === module) {
  getAndInsertCompanies().catch((err) => {
    logger.error("Insert Companies encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
