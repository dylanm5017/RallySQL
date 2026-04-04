import {
  getAndSyncWorkspaces,
  getWorkspacesFromRally,
  upsertDeletedWorkspaces,
  upsertWorkspaces,
} from "../../artifacts/workspaces/pipeline/sync";
import logger from "../logger";

export {
  getAndSyncWorkspaces,
  getWorkspacesFromRally,
  upsertDeletedWorkspaces,
  upsertWorkspaces,
};

if (require.main === module) {
  getAndSyncWorkspaces().catch((err) => {
    logger.error("Sync Workspaces encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
