export {
  bulkInsertInitiatives,
  getAndInsertInitiatives,
  getInitiativesFromRally as getInitiativesForSetup,
} from "./pipeline/setup";
export {
  getAndSyncInitiatives,
  getInitiativesFromRally as getInitiativesForSync,
  upsertDeletedInitiatives,
  upsertInitiatives,
} from "./pipeline/sync";
