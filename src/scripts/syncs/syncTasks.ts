import {
  getAndSyncTasks,
  getTasksFromRally,
  upsertDeletedTasks,
  upsertTasks,
} from "../../artifacts/tasks/pipeline/sync";
import logger from "../logger";

export {
  getAndSyncTasks,
  getTasksFromRally,
  upsertDeletedTasks,
  upsertTasks,
};

if (require.main === module) {
  getAndSyncTasks().catch((err) => {
    logger.error("Sync Tasks encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
