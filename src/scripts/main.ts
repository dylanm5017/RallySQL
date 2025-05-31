import { getAndInsertWorkspaces } from "./inserts/insertWorkspaces";
import { getAndInsertStories } from "./inserts/insertStories";
import { getAndInsertEpics } from "./inserts/insertEpics";
import { getAndInsertCompanies } from "./inserts/insertCompanies";
import { getAndInsertProjects } from "./inserts/insertProjects";
import { getAndInsertTasks } from "./inserts/insertTasks";
import { getAndInsertInitiatives } from "./inserts/insertInitiative";

async function main() {
  try {
    await Promise.all([
      getAndInsertInitiatives(),
      // getAndInsertWorkspaces(),
      // getAndInsertStories(),
      // getAndInsertCompanies(),
      // getAndInsertEpics(),
      // getAndInsertProjects(),
      // getAndInsertTasks(),
    ]);
    console.log("All pipelines finished successfully.");
    process.exit(0);
  } catch (err) {
    console.error("Pipeline error:", err);
    process.exit(1);
  }
}

main();
