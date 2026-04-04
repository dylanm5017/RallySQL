export {
  bulkInsertEpics,
  getAndInsertEpics,
  getEpicsFromRally as getEpicsForSetup,
} from "./pipeline/setup";
export {
  getAndSyncEpics,
  getEpicsFromRally as getEpicsForSync,
  upsertDeletedEpics,
  upsertEpics,
} from "./pipeline/sync";
