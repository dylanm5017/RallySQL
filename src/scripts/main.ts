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
import { get } from "http";
import { getAndSyncEpics } from "./syncs/syncEpics";
import { getAndSyncInitiatives } from "./syncs/syncInitiatives";
import { getAndSyncCompanies } from "./syncs/syncCompanies";
import { getAndSyncProjects } from "./syncs/syncProjects";
import { getAndSyncWorkspaces } from "./syncs/syncWorkspaces";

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
    await Promise.all([
      // getAndInsertWorkspaces(),
      // getAndInsertProjects(),
      // getAndInsertCompanies(),
      // getAndInsertInitiatives(),
      // getAndInsertFeatures(),
      // getAndInsertEpics(),
      // getAndInsertStories(),
      // getAndInsertTasks(),
    ]);

    // Run the SyncMetaData table creation last after all inserts
    await createSyncMetaTable(SYNC_ARTIFACTS_ARRAY);

    // Run the syncs after all inserts
    await Promise.all([
      getAndSyncTasks(),
      getAndSyncStories(),
      getAndSyncFeatures(),
      getAndSyncEpics(),
      getAndSyncInitiatives(),
      getAndSyncCompanies(),
      getAndSyncWorkspaces(),
      getAndSyncProjects(),
    ]);

    console.log("All pipelines finished successfully.");
    process.exit(0);
  } catch (err) {
    console.error("Pipeline error:", err);
    process.exit(1);
  }
}

main();
