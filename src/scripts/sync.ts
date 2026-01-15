import logger from "./logger";
import { getAndSyncCompanies } from "./syncs/syncCompanies";
import { getAndSyncEpics } from "./syncs/syncEpics";
import { getAndSyncFeatures } from "./syncs/syncFeatures";
import { getAndSyncInitiatives } from "./syncs/syncInitiatives";
import { getAndSyncIterations } from "./syncs/syncIterations";
import { getAndSyncProjects } from "./syncs/syncProjects";
import { getAndSyncStories } from "./syncs/syncStories";
import { getAndSyncTasks } from "./syncs/syncTasks";
import { getAndSyncTimeEntryItems } from "./syncs/syncTimeEntryItems";
import { getAndSyncTimeEntryValues } from "./syncs/syncTimeEntryValues";
import { getAndSyncWorkspaces } from "./syncs/syncWorkspaces";

export async function startSync() {

  const jobs = [
    getAndSyncTasks,
    getAndSyncStories,
    getAndSyncFeatures,
    getAndSyncEpics,
    getAndSyncInitiatives,
    getAndSyncTimeEntryItems,
    getAndSyncTimeEntryValues,
    getAndSyncCompanies,
    getAndSyncWorkspaces,
    getAndSyncProjects,
    getAndSyncIterations,
  ];

  logger.info("===== Starting SYNC pipelines =====");
  for (const job of jobs) {
    logger.info(`Starting pipeline: ${job.name}`);
    await job();
    logger.info(`Completed pipeline: ${job.name}`);
  }
  logger.info("All SYNC pipelines completed");
}

// When called via npm run sync, this will start the sync process
if (require.main === module) {
  startSync()
    .catch((err) => {
      logger.error("Sync encountered an error:", {
        error: err instanceof Error ? err.stack : err,
      });
      process.exit(1);
    })
    .then(() => {
      logger.info("Sync completed successfully. Exiting with code 0.");
      process.exit(0);
    });
}
