export {
  bulkInsertFeatures,
  getAndInsertFeatures,
  getFeaturesFromRally as getFeaturesForSetup,
} from "./pipeline/setup";
export {
  getAndSyncFeatures,
  getFeaturesFromRally as getFeaturesForSync,
  upsertDeletedFeatures,
  upsertFeatures,
} from "./pipeline/sync";
