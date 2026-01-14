import rallyClient from "../clients/rallyClient";
import { ColumnDef } from "../schema/COLUMN_TYPE";
import { TIME_ENTRY_ITEM_COLUMNS } from "../schema/TIME_ENTRY_ITEM_COLUMNS";
import logger from "../scripts/logger";

export interface TimeEntryItem {
  ObjectID: number;
  User?: string;
  WorkProduct?: number;
  Task?: number;
  Project?: number;
  WeekStartDate?: Date;
  CreatedAt?: Date;
  UpdatedAt?: Date;
  LastUpdateDate?: Date;
  _type?: string;
}

function hasRallyField(
  col: ColumnDef<TimeEntryItem>
): col is ColumnDef<TimeEntryItem> & { rallyField: keyof TimeEntryItem } {
  return typeof col.rallyField === "string";
}

const rallyCols = TIME_ENTRY_ITEM_COLUMNS.filter(hasRallyField);
const fetchFields = rallyCols.map((c) => c.rallyField);

export const fetchAllTimeEntryItems = async (): Promise<TimeEntryItem[]> => {
  const pageSize = 200;
  let start = 1;
  let allItems: TimeEntryItem[] = [];
  let totalResultCount = Infinity;

  while (allItems.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "timeentryitem",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;

    if (Results.length === 0) break;

    const pageItems: TimeEntryItem[] = transformResultsToTimeEntryItems(Results);

    allItems = allItems.concat(pageItems);
    start += Results.length;
  }

  return allItems;
};

export const fetchTimeEntryItemsSinceLastSync = async (
  lastSyncDate: Date | null = null
): Promise<TimeEntryItem[]> => {
  const query = lastSyncDate
    ? `(LastUpdateDate > "${lastSyncDate.toISOString()}")`
    : undefined;

  if (!query) {
    logger.info("No last sync date provided, returning empty time entry items.");
    return [];
  }

  const pageSize = 200;
  let start = 1;
  let itemsToUpdate: TimeEntryItem[] = [];
  let totalResultCount = Infinity;

  while (itemsToUpdate.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "timeentryitem",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      query,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;

    if (Results.length === 0) break;

    const pageItems: TimeEntryItem[] = transformResultsToTimeEntryItems(Results);

    itemsToUpdate = itemsToUpdate.concat(pageItems);
    start += Results.length;
  }

  return itemsToUpdate;
};

function transformResultsToTimeEntryItems(Results: any) {
  Results.forEach((item: any) => {
    if (item.WorkProduct) item.WorkProduct = item.WorkProduct.ObjectID;
    if (item.Task) item.Task = item.Task.ObjectID;
    if (item.Project) item.Project = item.Project.ObjectID;
    if (item.User) item.User = item.User._refObjectName;
  });

  const pageItems: TimeEntryItem[] = Results.map((item: any) => ({
    ObjectID: item.ObjectID,
    User: item.User,
    WorkProduct: item.WorkProduct,
    Task: item.Task,
    Project: item.Project,
    WeekStartDate: item.WeekStartDate ? new Date(item.WeekStartDate) : undefined,
    LastUpdateDate: item.LastUpdateDate
      ? new Date(item.LastUpdateDate)
      : undefined,
    _type: "TimeEntryItem",
  }));

  return pageItems;
}
