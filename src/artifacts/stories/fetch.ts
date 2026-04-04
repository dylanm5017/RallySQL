import rallyClient from "../../clients/rallyClient";
import { fetchWithRetry } from "../../apis/fetchUtils";
import type { RallyStoryRaw } from "./types";

const STORY_FETCH_FIELDS = [
  "ObjectID",
  "Name",
  "_type",
  "FormattedID",
  "UnifiedParent.ObjectID",
  "Project",
  "LastUpdateDate",
  "Tags",
  "Iteration",
  "Owner",
] as const;

const STORY_PAGE_SIZE = 200;

async function queryStories(query?: string): Promise<RallyStoryRaw[]> {
  let start = 1;
  let totalResultCount = Infinity;
  let allStories: RallyStoryRaw[] = [];

  while (allStories.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "hierarchicalrequirement",
      fetch: [...STORY_FETCH_FIELDS],
      pagesize: STORY_PAGE_SIZE,
      limit: Infinity,
      start,
      query,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) {
      break;
    }

    allStories = allStories.concat(Results as RallyStoryRaw[]);
    start += Results.length;

    if (Results.length < STORY_PAGE_SIZE) {
      break;
    }
  }

  return allStories;
}

export async function fetchAllStoriesRaw(): Promise<RallyStoryRaw[]> {
  return fetchWithRetry(() => queryStories());
}

export async function fetchStoriesSinceLastSyncRaw(
  lastSyncDate: Date
): Promise<RallyStoryRaw[]> {
  const query = `(LastUpdateDate > "${lastSyncDate.toISOString()}")`;
  return fetchWithRetry(() => queryStories(query));
}
