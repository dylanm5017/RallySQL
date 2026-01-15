import { createSyncMetaTable } from "./create/createSyncMetaTable";
import { getAndInsertCompanies } from "./inserts/insertCompanies";
import { getAndInsertEpics } from "./inserts/insertEpics";
import { getAndInsertFeatures } from "./inserts/insertFeatures";
import { getAndInsertInitiatives } from "./inserts/insertInitiative";
import { getAndInsertIterations } from "./inserts/insertIterations";
import { getAndInsertProjects } from "./inserts/insertProjects";
import { getAndInsertStories } from "./inserts/insertStories";
import { getAndInsertTasks } from "./inserts/insertTasks";
import { getAndInsertWorkspaces } from "./inserts/insertWorkspaces";
import logger from "./logger";
import { SYNC_ARTIFACTS_ARRAY } from "./main";


export default async function setup() {
  logger.info("===== Starting INSERT pipelines =====");
  // List of jobs in order (edit order as needed for dependencies)
  const jobs = [
    // getAndInsertWorkspaces,
    // getAndInsertProjects,
    // getAndInsertCompanies,
    // getAndInsertIterations,
    getAndInsertInitiatives,
    // getAndInsertEpics,
    // getAndInsertFeatures,
    // getAndInsertStories,
    //getAndInsertTasks,
  ];

  for (const job of jobs) {
    logger.info(`Starting pipeline: ${job.name}`);
    await job();
    logger.info(`Completed pipeline: ${job.name}`);
  }

  logger.info("All INSERT pipelines completed");

  // 2) Create or update the SyncMetaData table
  logger.info(
    "• Creating/updating SyncMetaTable for artifacts:",
    SYNC_ARTIFACTS_ARRAY
  );
  await createSyncMetaTable(SYNC_ARTIFACTS_ARRAY);
  logger.info("SyncMetaTable creation/update finished");
}

// When called via npm run setup, this will start the setup process
if (require.main === module) {
  setup()
    .catch((err) => {
      logger.error("Setup encountered an error:", {
        error: err instanceof Error ? err.stack : err,
      });
      process.exit(1);
    })
    .then(() => {
      logger.info("Setup completed successfully. Exiting with code 0.");
      process.exit(0);
    });
}
