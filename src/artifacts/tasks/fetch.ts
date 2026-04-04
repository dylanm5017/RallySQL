import rallyClient from "../../clients/rallyClient";
import { fetchWithRetry } from "../../apis/fetchUtils";
import type { RallyTaskRaw } from "./types";

const TASK_FETCH_FIELDS = [
  "ObjectID",
  "Name",
  "FormattedID",
  "TimeSpent",
  "Estimate",
  "ToDo",
  "WorkProduct",
  "CreatedBy",
  "Project",
  "State",
  "Iteration",
  "c_Billable",
  "c_Meeting",
  "LastUpdateDate",
  "_type",
  "Owner",
  "Tags",
] as const;

const TASK_PAGE_SIZE = 200;

async function queryTasks(query?: string): Promise<RallyTaskRaw[]> {
  let start = 1;
  let totalResultCount = Infinity;
  let allTasks: RallyTaskRaw[] = [];

  while (allTasks.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "task",
      fetch: [...TASK_FETCH_FIELDS],
      pagesize: TASK_PAGE_SIZE,
      limit: Infinity,
      start,
      query,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) {
      break;
    }

    allTasks = allTasks.concat(Results as RallyTaskRaw[]);
    start += Results.length;
  }

  return allTasks;
}

export async function fetchAllTasksRaw(): Promise<RallyTaskRaw[]> {
  return fetchWithRetry(() => queryTasks());
}

export async function fetchTasksSinceLastSyncRaw(
  lastSyncDate: Date
): Promise<RallyTaskRaw[]> {
  const query = `(LastUpdateDate > "${lastSyncDate.toISOString()}")`;
  return fetchWithRetry(() => queryTasks(query));
}
