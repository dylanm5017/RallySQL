// src/main.js

import { getAndInsertWorkspaces } from "./inserts/insertWorkspaces";
import { getAndInsertStories } from "./inserts/insertStories";
import { getAndInsertEpics } from "./inserts/insertEpics";
import { getAndInsertCompanies } from "./inserts/insertCompanies";
import { getAndInsertProjects } from "./inserts/insertProjects";
import { getAndInsertTasks } from "./inserts/insertTasks";
import { getAndInsertInitiatives } from "./inserts/insertInitiative";
import { getAndInsertFeatures } from "./inserts/insertFeatures";
import { createSyncMetaTable } from "./create/createSyncMetaTable";
import { getAndSyncTasks } from "./syncs/syncTasks";
import { getAndSyncStories } from "./syncs/syncStories";
import { getAndSyncFeatures } from "./syncs/syncFeatures";
import { getAndSyncEpics } from "./syncs/syncEpics";
import { getAndSyncInitiatives } from "./syncs/syncInitiatives";
import { getAndSyncCompanies } from "./syncs/syncCompanies";
import { getAndSyncProjects } from "./syncs/syncProjects";
import { getAndSyncWorkspaces } from "./syncs/syncWorkspaces";
import logger from "./logger";

export const SYNC_ARTIFACTS = {
  Company: "Companies",
  Initiative: "Initiatives",
  Feature: "Features",
  Epic: "Epics",
  Story: "Stories",
  Task: "Tasks",
  Project: "Projects",
  Workspace: "Workspaces",
};

export const SYNC_ARTIFACTS_ARRAY = Object.values(SYNC_ARTIFACTS);

async function main() {
  try {
    logger.info("===== Starting INSERT pipelines =====");

    // 1) Run all "getAndInsert" jobs in parallel
    await Promise.all([
      getAndInsertWorkspaces(),
      getAndInsertProjects(),
      getAndInsertCompanies(),
      getAndInsertInitiatives(),
      getAndInsertFeatures(),
      getAndInsertEpics(),
      getAndInsertStories(),
      getAndInsertTasks(),
    ]);
    logger.info("All INSERT pipelines completed");

    // 2) Create or update the SyncMetaData table
    logger.info(
      "• Creating/updating SyncMetaTable for artifacts:",
      SYNC_ARTIFACTS_ARRAY
    );
    await createSyncMetaTable(SYNC_ARTIFACTS_ARRAY);
    logger.info("SyncMetaTable creation/update finished");

    // 3) Run all "getAndSync" jobs in parallel
    logger.info("===== Starting SYNC pipelines =====");
    await Promise.all([
      // getAndSyncTasks(),
      // getAndSyncStories(),
      // getAndSyncFeatures(),
      // getAndSyncEpics(),
      // getAndSyncInitiatives(),
      // getAndSyncCompanies(),
      // getAndSyncWorkspaces(),
      // getAndSyncProjects(),
    ]);
    logger.info("All SYNC pipelines completed");

    logger.info("All pipelines finished successfully. Exiting with code 0.");
    process.exit(0);
  } catch (err) {
    if (err instanceof Error) {
      logger.error("Pipeline error encountered:", {
        error: err.stack || err.message,
      });
    } else {
      logger.error("Pipeline error encountered:", { error: err });
    }
    process.exit(1);
  }
}

main();
