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

export const SYNC_ARTIFACTS = {
  Company: "Companies",
  Initiative: "Initiatives",
  Feature: "Features",
  Epic: "Epics",
  Story: "Stories",
  Task: "Tasks",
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
      // Add other sync functions here as needed
    ]);

    console.log("All pipelines finished successfully.");
    process.exit(0);
  } catch (err) {
    console.error("Pipeline error:", err);
    process.exit(1);
  }
}

main();
