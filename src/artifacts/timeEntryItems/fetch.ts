import rallyClient from "../../clients/rallyClient";
import { fetchWithRetry } from "../../apis/fetchUtils";
import type { RallyTimeEntryItemRaw } from "./types";

const TIME_ENTRY_ITEM_FETCH_FIELDS = [
  "ObjectID",
  "User",
  "WorkProduct",
  "Task",
  "Project",
  "WeekStartDate",
  "LastUpdateDate",
  "_type",
] as const;

const TIME_ENTRY_ITEM_PAGE_SIZE = 200;

async function queryTimeEntryItems(
  query?: string
): Promise<RallyTimeEntryItemRaw[]> {
  let start = 1;
  let totalResultCount = Infinity;
  let allItems: RallyTimeEntryItemRaw[] = [];

  while (allItems.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "timeentryitem",
      fetch: [...TIME_ENTRY_ITEM_FETCH_FIELDS],
      pagesize: TIME_ENTRY_ITEM_PAGE_SIZE,
      limit: Infinity,
      start,
      query,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) {
      break;
    }

    allItems = allItems.concat(Results as RallyTimeEntryItemRaw[]);
    start += Results.length;
  }

  return allItems;
}

export async function fetchAllTimeEntryItemsRaw(): Promise<RallyTimeEntryItemRaw[]> {
  return fetchWithRetry(() => queryTimeEntryItems());
}

export async function fetchTimeEntryItemsSinceLastSyncRaw(
  lastSyncDate: Date
): Promise<RallyTimeEntryItemRaw[]> {
  const query = `(LastUpdateDate > "${lastSyncDate.toISOString()}")`;
  return fetchWithRetry(() => queryTimeEntryItems(query));
}
