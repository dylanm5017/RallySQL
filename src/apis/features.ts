import rallyClient from "../clients/rallyClient";
import { ColumnDef } from "../schema/COLUMN_TYPE";
import { FEATURE_COLUMNS } from "../schema/FEATURE_COLUMNS";
import logger from "../scripts/logger";

// Define types or interfaces for better type safety
export interface Feature {
  Name: string;
  ObjectID: number;
  CreationDate?: Date;
  Workspace?: number;
  Project?: number;
  CreatedBy?: string;
  Description?: string;
  FormattedID?: string;
  Owner?: string;
  PlannedStartDate?: Date;
  PlannedEndDate?: Date;
  c_QuickbooksCustomerNameID?: string;
  c_QuickbooksServices?: string;
  c_SOWExpiration?: Date;
  State?: string;
  Parent?: number;
  LastUpdateDate?: Date;
  _type?: string;
  Tags?: string[];
}

function hasRallyField(
  col: ColumnDef<Feature>
): col is ColumnDef<Feature> & { rallyField: keyof Feature } {
  return typeof col.rallyField === "string";
}

const rallyCols = FEATURE_COLUMNS.filter(hasRallyField);
const fetchFields = rallyCols.map((c) => c.rallyField);

// Multi‐page fetch for Features
export const fetchAllFeatures = async (): Promise<Feature[]> => {
  const pageSize = 200; // WSAPI v1.x max page-size
  let start = 1; // Rally is 1-based
  let allFeatures: Feature[] = [];
  let totalResultCount = Infinity;

  while (allFeatures.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Feature",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity, // ensure the toolkit will keep paging
      start,
      workspaceScopeDown: true, // include child projects if needed
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) break;

    // Flatten nested refs
    const pageFeatures: Feature[] = transformResultsToFeatures(Results);

    allFeatures = allFeatures.concat(pageFeatures);
    start += Results.length;
  }

  return allFeatures;
};

export const fetchFeaturesSinceLastSync = async (
  lastSyncDate: Date
): Promise<Feature[]> => {
  if (!lastSyncDate) {
    logger.info("No lastSyncDate provided, returning empty feature list.");
    return [];
  }
  const query = lastSyncDate
    ? `(LastUpdateDate > "${lastSyncDate.toISOString()}")`
    : undefined;

  const pageSize = 200; // WSAPI v1.x max page-size
  let start = 1; // Rally is 1-based
  let featuresToUpdate: Feature[] = [];
  let totalResultCount = Infinity;

  while (featuresToUpdate.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Feature",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity, // ensure the toolkit will keep paging
      start,
      query,
      workspaceScopeDown: true, // include child projects if needed
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) break;

    // Flatten nested refs
    const pageFeatures: Feature[] = transformResultsToFeatures(Results);

    featuresToUpdate = featuresToUpdate.concat(pageFeatures);
    start += Results.length;
  }

  return featuresToUpdate;
};

function transformResultsToFeatures(Results: any) {
  Results.forEach((item: any) => {
    if (item.Workspace) item.Workspace = item.Workspace.ObjectID;
    if (item.Project) item.Project = item.Project.ObjectID;
    if (item.CreatedBy) item.CreatedBy = item.CreatedBy._refObjectName;
    if (item.Owner) item.Owner = item.Owner._refObjectName;
    if (item.State) item.State = item.State._refObjectName;
    if (item.Parent) item.Parent = item.Parent.ObjectID;
    if (item._type) item._type = "Feature";
    if (item.Tags && Array.isArray(item.Tags._tagsNameArray)) {
      // map the _tagsNameArray down to just the Name string
      item.Tags = item.Tags._tagsNameArray.map(
        (tag: { Name: any }) => tag.Name
      );
    } else {
      item.Tags = [];
    }
  });

  // Map into Feature type
  const pageFeatures: Feature[] = Results.map((item: any) => ({
    Name: item.Name,
    ObjectID: item.ObjectID,
    CreationDate: item.CreationDate ? new Date(item.CreationDate) : undefined,
    Workspace: item.Workspace,
    Project: item.Project,
    CreatedBy: item.CreatedBy,
    Description: item.Description,
    FormattedID: item.FormattedID,
    Owner: item.Owner,
    PlannedStartDate: item.PlannedStartDate
      ? new Date(item.PlannedStartDate)
      : undefined,
    PlannedEndDate: item.PlannedEndDate
      ? new Date(item.PlannedEndDate)
      : undefined,
    c_QuickbooksCustomerNameID: item.c_QuickbooksCustomerNameID,
    c_QuickbooksServices: item.c_QuickbooksServices,
    c_SOWExpiration: item.c_SOWExpiration
      ? new Date(item.c_SOWExpiration)
      : undefined,
    State: item.State,
    Parent: item.Parent,
    LastUpdateDate: item.LastUpdateDate
      ? new Date(item.LastUpdateDate)
      : undefined,
    _type: "Feature",
    Tags: item.Tags ?? [],
  }));
  return pageFeatures;
}
