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
import { log } from "console";
import setup from "./setup";
import { startSync } from "./sync";

export const SYNC_ARTIFACTS = {
  Company: "Companies",
  Initiative: "Initiatives",
  Feature: "Features",
  Epic: "Epics",
  Story: "Stories",
  Task: "Tasks",
  TimeEntryItem: "TimeEntryItems",
  TimeEntryValue: "TimeEntryValues",
  Project: "Projects",
  Workspace: "Workspaces",
  Iteration: "Iterations",
};

export const SYNC_ARTIFACTS_ARRAY = Object.values(SYNC_ARTIFACTS);

async function main() {
  try {
    log("===== Starting Setup pipelines =====");
    // Logic that setups the database and inserts initial data
    // Alternatively, you can run this via npm run setup
    //await setup();
    logger.info("All pipelines finished successfully. Exiting with code 0.");

    // Optionally, you can run the syncs after setup
    // Logic that will sync all tables with Rally Data.
    // Alternatively, you can run this via npm run sync
    //await startSync();
    // process.exit(0);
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
