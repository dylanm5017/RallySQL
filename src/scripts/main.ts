import { getAndInsertWorkspaces } from "./inserts/insertWorkspaces";
import { getAndInsertStories } from "./inserts/insertStories";
import { getAndInsertEpics } from "./inserts/insertEpics";
import { getAndInsertCompanies } from "./inserts/insertCompanies";
import { getAndInsertProjects } from "./inserts/insertProjects";
import { getAndInsertTasks } from "./inserts/insertTasks";
import { getAndInsertInitiatives } from "./inserts/insertInitiative";
import { getAndInsertFeatures } from "./inserts/insertFeatures";
import { createSyncMetaTable } from "./create/createSyncMetaTable";

const SYNC_ARTIFACTS = [
  "Companies",
  "Initiatives",
  "Features",
  "Epics",
  "Stories",
  "Tasks",
];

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
    await createSyncMetaTable(SYNC_ARTIFACTS);

    console.log("All pipelines finished successfully.");
    process.exit(0);
  } catch (err) {
    console.error("Pipeline error:", err);
    process.exit(1);
  }
}

main();
