import {
  bulkInsertTasks,
  getAndInsertTasks,
  getTasksFromRally,
} from "../../artifacts/tasks/pipeline/setup";
import logger from "../logger";

export { bulkInsertTasks, getAndInsertTasks, getTasksFromRally };

if (require.main === module) {
  getAndInsertTasks().catch((err) => {
    logger.error("Insert Tasks encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
