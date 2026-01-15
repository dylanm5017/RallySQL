import rallyClient from "../clients/rallyClient";
import { ColumnDef } from "../schema/COLUMN_TYPE";
import { TIME_ENTRY_VALUE_COLUMNS } from "../schema/TIME_ENTRY_VALUE_COLUMNS";
import logger from "../scripts/logger";

export interface TimeEntryValue {
  ObjectID: number;
  TimeEntryItem?: number;
  DateVal?: Date;
  Hours?: number;
  CreatedAt?: Date;
  UpdatedAt?: Date;
  LastUpdateDate?: Date;
  _type?: string;
}

function hasRallyField(
  col: ColumnDef<TimeEntryValue>
): col is ColumnDef<TimeEntryValue> & { rallyField: keyof TimeEntryValue } {
  return typeof col.rallyField === "string";
}

const rallyCols = TIME_ENTRY_VALUE_COLUMNS.filter(hasRallyField);
const fetchFields = rallyCols.map((c) => c.rallyField);

export const fetchAllTimeEntryValues = async (): Promise<TimeEntryValue[]> => {
  const pageSize = 200;
  let start = 1;
  let allValues: TimeEntryValue[] = [];
  let totalResultCount = Infinity;

  while (allValues.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "timeentryvalue",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;

    if (Results.length === 0) break;

    const pageValues: TimeEntryValue[] =
      transformResultsToTimeEntryValues(Results);

    allValues = allValues.concat(pageValues);
    start += Results.length;
  }

  return allValues;
};

export const fetchTimeEntryValuesSinceLastSync = async (
  lastSyncDate: Date | null = null
): Promise<TimeEntryValue[]> => {
  const query = lastSyncDate
    ? `(LastUpdateDate > "${lastSyncDate.toISOString()}")`
    : undefined;

  if (!query) {
    logger.info("No last sync date provided, returning empty time entry values.");
    return [];
  }

  const pageSize = 200;
  let start = 1;
  let valuesToUpdate: TimeEntryValue[] = [];
  let totalResultCount = Infinity;

  while (valuesToUpdate.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "timeentryvalue",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      query,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;

    if (Results.length === 0) break;

    const pageValues: TimeEntryValue[] =
      transformResultsToTimeEntryValues(Results);

    valuesToUpdate = valuesToUpdate.concat(pageValues);
    start += Results.length;
  }

  return valuesToUpdate;
};

function transformResultsToTimeEntryValues(Results: any) {
  Results.forEach((item: any) => {
    if (item.TimeEntryItem) item.TimeEntryItem = item.TimeEntryItem.ObjectID;
  });

  const pageValues: TimeEntryValue[] = Results.map((item: any) => ({
    ObjectID: item.ObjectID,
    TimeEntryItem: item.TimeEntryItem,
    DateVal: item.DateVal ? new Date(item.DateVal) : undefined,
    Hours: item.Hours,
    LastUpdateDate: item.LastUpdateDate
      ? new Date(item.LastUpdateDate)
      : undefined,
    _type: "TimeEntryValue",
  }));

  return pageValues;
}
