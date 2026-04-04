import {
  getAndSyncStories,
  getStoriesFromRally,
  upsertDeletedStories,
  upsertStories,
} from "../../artifacts/stories/pipeline/sync";
import logger from "../logger";

export {
  getAndSyncStories,
  getStoriesFromRally,
  upsertDeletedStories,
  upsertStories,
};

if (require.main === module) {
  getAndSyncStories().catch((err) => {
    logger.error("Sync Stories encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
