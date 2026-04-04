import {
  bulkInsertWorkspaces,
  getAndInsertWorkspaces,
  getWorkspacesFromRally,
} from "../../artifacts/workspaces/pipeline/setup";
import logger from "../logger";

export {
  bulkInsertWorkspaces,
  getAndInsertWorkspaces,
  getWorkspacesFromRally,
};

if (require.main === module) {
  getAndInsertWorkspaces().catch((err) => {
    logger.error("Insert Workspaces encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
