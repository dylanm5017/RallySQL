export {
  bulkInsertProjects,
  getAndInsertProjects,
  getProjectsFromRally as getProjectsForSetup,
} from "./pipeline/setup";
export {
  getAndSyncProjects,
  getProjectsFromRally as getProjectsForSync,
  upsertDeletedProjects,
  upsertProjects,
} from "./pipeline/sync";
