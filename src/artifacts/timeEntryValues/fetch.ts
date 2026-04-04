import rallyClient from "../../clients/rallyClient";
import { fetchWithRetry } from "../../apis/fetchUtils";
import type { RallyTimeEntryValueRaw } from "./types";

const TIME_ENTRY_VALUE_FETCH_FIELDS = [
  "ObjectID",
  "TimeEntryItem",
  "DateVal",
  "Hours",
  "LastUpdateDate",
  "_type",
] as const;

const TIME_ENTRY_VALUE_PAGE_SIZE = 200;

async function queryTimeEntryValues(
  query?: string
): Promise<RallyTimeEntryValueRaw[]> {
  let start = 1;
  let totalResultCount = Infinity;
  let allValues: RallyTimeEntryValueRaw[] = [];

  while (allValues.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "timeentryvalue",
      fetch: [...TIME_ENTRY_VALUE_FETCH_FIELDS],
      pagesize: TIME_ENTRY_VALUE_PAGE_SIZE,
      limit: Infinity,
      start,
      query,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) {
      break;
    }

    allValues = allValues.concat(Results as RallyTimeEntryValueRaw[]);
    start += Results.length;
  }

  return allValues;
}

export async function fetchAllTimeEntryValuesRaw(): Promise<RallyTimeEntryValueRaw[]> {
  return fetchWithRetry(() => queryTimeEntryValues());
}

export async function fetchTimeEntryValuesSinceLastSyncRaw(
  lastSyncDate: Date
): Promise<RallyTimeEntryValueRaw[]> {
  const query = `(LastUpdateDate > "${lastSyncDate.toISOString()}")`;
  return fetchWithRetry(() => queryTimeEntryValues(query));
}
