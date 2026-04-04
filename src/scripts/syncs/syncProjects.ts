import {
  getAndSyncProjects,
  getProjectsFromRally,
  upsertDeletedProjects,
  upsertProjects,
} from "../../artifacts/projects/pipeline/sync";
import logger from "../logger";

export {
  getAndSyncProjects,
  getProjectsFromRally,
  upsertDeletedProjects,
  upsertProjects,
};

if (require.main === module) {
  getAndSyncProjects().catch((err) => {
    logger.error("Sync projects encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
