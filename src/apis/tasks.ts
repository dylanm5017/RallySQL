import { exit } from "process";
import rallyClient from "../clients/rallyClient";
import { ColumnDef } from "../schema/COLUMN_TYPE";
import { TASK_COLUMNS } from "../schema/TASK_COLUMNS";
import logger from "../scripts/logger";

// Define types for just the fields you need

export interface Task {
  Name: string;
  ObjectID: number;
  FormattedID: string;
  TimeSpent: number;
  Estimate: number;
  ToDo: number;
  WorkProduct: number;
  CreatedBy: string;
  Project?: number;
  State?: string;
  Iteration?: string;
  c_Billable: boolean;
  c_Meeting: boolean;
  CreatedAt?: Date;
  UpdatedAt?: Date;
  LastUpdateDate?: Date;
  _type?: string;
  Owner?: string;
  Tags?: string[];
}

function hasRallyField(
  col: ColumnDef<Task>
): col is ColumnDef<Task> & { rallyField: keyof Task } {
  return typeof col.rallyField === "string";
}

const rallyCols = TASK_COLUMNS.filter(hasRallyField);
const fetchFields = rallyCols.map((c) => c.rallyField);

// Multi‐page fetch for Tasks
export const fetchAllTasks = async (): Promise<Task[]> => {
  const pageSize = 200; // WSAPI v1.x max page-size
  let start = 1; // Rally is 1-based
  let allTasks: Task[] = [];
  let totalResultCount = Infinity;

  while (allTasks.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "task",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      workspaceScopeDown: true, // include child projects if needed
    });

    // on first iteration this tells us how many there really are
    totalResultCount = TotalResultCount;

    // if for some reason WSAPI returns zero, bail out
    if (Results.length === 0) break;

    // fix up nested refs
    const pageTasks: Task[] = transformResultsToTasks(Results);

    allTasks = allTasks.concat(pageTasks);
    start += Results.length; // advance by however many you actually got back
  }

  return allTasks;
};

// get Tasks since the last sync date
export const fetchTasksSinceLastSync = async (
  lastSyncDate: Date | null = null
): Promise<Task[]> => {
  // ex: const query = '(LastUpdateDate > "2025-05-21T00:00:00Z")';
  const query = lastSyncDate
    ? `(LastUpdateDate > "${lastSyncDate.toISOString()}")`
    : undefined;

  if (!query) {
    logger.info("No last sync date provided, returning empty task list.");
    return [];
  }

  const pageSize = 200; // WSAPI v1.x max page-size
  let start = 1; // Rally is 1-based
  let taskToUpdate: Task[] = [];
  let totalResultCount = Infinity;

  while (taskToUpdate.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "task",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      query,
      workspaceScopeDown: true, // include child projects if needed
    });

    // on first iteration this tells us how many there really are
    totalResultCount = TotalResultCount;

    // if for some reason WSAPI returns zero, bail out
    if (Results.length === 0) break;

    // fix up nested refs
    const pageTasks: Task[] = transformResultsToTasks(Results);

    taskToUpdate = taskToUpdate.concat(pageTasks);
    start += Results.length; // advance by however many you actually got back
  }

  return taskToUpdate;
};

function transformResultsToTasks(Results: any) {
  Results.forEach((item: any) => {
    if (item.WorkProduct) item.WorkProduct = item.WorkProduct.ObjectID;
    if (item.CreatedBy) item.CreatedBy = item.CreatedBy._refObjectName;
    if (item.Project) item.Project = item.Project.ObjectID;
    if (item.Iteration) item.Iteration = item.Iteration._refObjectName;
    if (item.Owner) item.Owner = item.Owner._refObjectName;
    if (item.Tags && Array.isArray(item.Tags._tagsNameArray)) {
      // map the _tagsNameArray down to just the Name string
      item.Tags = item.Tags._tagsNameArray.map(
        (tag: { Name: any }) => tag.Name
      );
    } else {
      item.Tags = [];
    }
  });

  // map into your Task type
  const pageTasks: Task[] = Results.map((item: any) => ({
    Name: item._refObjectName,
    ObjectID: item.ObjectID,
    FormattedID: item.FormattedID,
    TimeSpent: item.TimeSpent,
    Estimate: item.Estimate,
    ToDo: item.ToDo,
    WorkProduct: item.WorkProduct,
    CreatedBy: item.CreatedBy,
    Project: item.Project,
    State: item.State,
    Iteration: item.Iteration,
    c_Billable: item.c_Billable,
    c_Meeting: item.c_Meeting,
    LastUpdateDate: item.LastUpdateDate
      ? new Date(item.LastUpdateDate)
      : undefined,
    _type: "Task",
    Owner: item.Owner,
    Tags: item.Tags || [],
  }));
  return pageTasks;
}
