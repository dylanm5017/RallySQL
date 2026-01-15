import rallyClient from "../clients/rallyClient";
import { ColumnDef } from "../schema/COLUMN_TYPE";
import { ITERATION_COLUMNS } from "../schema/ITERATION_COLUMNS";
import logger from "../scripts/logger";

export interface Iteration {
  Name: string;
  ObjectID: number;
  StartDate?: Date;
  EndDate?: Date;
  State?: string;
  PlannedVelocity?: number;
  Project?: number;
  Workspace?: number;
  LastUpdateDate?: Date;
  _type?: string;
}

function hasRallyField(
  col: ColumnDef<Iteration>
): col is ColumnDef<Iteration> & { rallyField: keyof Iteration } {
  return typeof col.rallyField === "string";
}

const rallyCols = ITERATION_COLUMNS.filter(hasRallyField);
const fetchFields = rallyCols.map((c) => c.rallyField);

export const fetchAllIterations = async (): Promise<Iteration[]> => {
  const pageSize = 200;
  let start = 1;
  let allIterations: Iteration[] = [];
  let totalResultCount = Infinity;

  while (allIterations.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "iteration",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) break;

    const pageIterations: Iteration[] = transformResultsToIterations(Results);

    allIterations = allIterations.concat(pageIterations);
    start += Results.length;

    if (Results.length < pageSize) break;
  }

  return allIterations;
};

export const fetchIterationsSinceLastSync = async (
  lastSyncDate: Date
): Promise<Iteration[]> => {
  const query = lastSyncDate
    ? `(LastUpdateDate > "${lastSyncDate.toISOString()}")`
    : undefined;

  if (!query) {
    logger.info("No last sync date provided, skipping iteration fetch.");
    return [];
  }

  const pageSize = 200;
  let start = 1;
  let iterationsToUpdate: Iteration[] = [];
  let totalResultCount = Infinity;

  while (iterationsToUpdate.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "iteration",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      query,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) break;

    const pageIterations: Iteration[] = transformResultsToIterations(Results);

    iterationsToUpdate = iterationsToUpdate.concat(pageIterations);
    start += Results.length;

    if (Results.length < pageSize) break;
  }

  return iterationsToUpdate;
};

function transformResultsToIterations(Results: any) {
  Results.forEach((item: any) => {
    if (item.Project) item.Project = item.Project.ObjectID;
    if (item.Workspace) item.Workspace = item.Workspace.ObjectID;
    if (item.State && item.State._refObjectName) {
      item.State = item.State._refObjectName;
    }
    if (item._type) item._type = "Iteration";
  });

  const pageIterations: Iteration[] = Results.map((item: any) => ({
    Name: item.Name,
    ObjectID: item.ObjectID,
    StartDate: item.StartDate ? new Date(item.StartDate) : undefined,
    EndDate: item.EndDate ? new Date(item.EndDate) : undefined,
    State: item.State ?? null,
    PlannedVelocity: item.PlannedVelocity ?? null,
    Project: item.Project ?? null,
    Workspace: item.Workspace ?? null,
    LastUpdateDate: item.LastUpdateDate
      ? new Date(item.LastUpdateDate)
      : undefined,
    _type: "Iteration",
  }));

  return pageIterations;
}
