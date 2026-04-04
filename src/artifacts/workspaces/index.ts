export {
  bulkInsertWorkspaces,
  getAndInsertWorkspaces,
  getWorkspacesFromRally as getWorkspacesForSetup,
} from "./pipeline/setup";
export {
  getAndSyncWorkspaces,
  getWorkspacesFromRally as getWorkspacesForSync,
  upsertDeletedWorkspaces,
  upsertWorkspaces,
} from "./pipeline/sync";
