import {
  getAndSyncCompanies,
  getCompaniesFromRally,
  upsertCompanies,
  upsertDeletedCompanies,
} from "../../artifacts/companies/pipeline/sync";
import logger from "../logger";

export {
  getAndSyncCompanies,
  getCompaniesFromRally,
  upsertCompanies,
  upsertDeletedCompanies,
};

if (require.main === module) {
  getAndSyncCompanies().catch((err) => {
    logger.error("Sync companies encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
