import {
  bulkInsertStories,
  getAndInsertStories,
  getStoriesFromRally,
} from "../../artifacts/stories/pipeline/setup";
import logger from "../logger";

export { bulkInsertStories, getAndInsertStories, getStoriesFromRally };

if (require.main === module) {
  getAndInsertStories().catch((err) => {
    logger.error("Insert Stories encountered an error:", {
      error: err instanceof Error ? err.stack : err,
    });
    process.exit(1);
  });
}
