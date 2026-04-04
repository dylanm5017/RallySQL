import {
  bulkInsertProjects,
  getAndInsertProjects,
  getProjectsFromRally,
} from "../../artifacts/projects/pipeline/setup";
import logger from "../logger";

export { bulkInsertProjects, getAndInsertProjects, getProjectsFromRally };

if (require.main === module) {
  getAndInsertProjects().catch((err) => {
    logger.error("Insert Projects encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
