import rallyClient from "../clients/rallyClient";
import { ColumnDef } from "../schema/COLUMN_TYPE";
import { INITIATIVE_COLUMNS } from "../schema/INITIATIVE_COLUMNS";
import logger from "../scripts/logger";

// Define types or interfaces for better type safety
export interface Initiative {
  Name: string;
  ObjectID: number;
  CreationDate?: Date;
  CreatedBy?: string;
  Parent?: number;
  State?: string;
  FormattedID?: string;
  Owner?: string;
  c_HourlyRate?: number;
  Project?: number;
  c_VoluntarySpend?: boolean;
  c_FixedBidRate?: number;
  Tags?: string[];
  c_QuickbooksCustomerNameID?: string;
  c_QuickbooksServices?: string;
  LastUpdateDate?: Date;
  _type?: string;
}

function hasRallyField(
  col: ColumnDef<Initiative>
): col is ColumnDef<Initiative> & { rallyField: keyof Initiative } {
  return typeof col.rallyField === "string";
}

const rallyCols = INITIATIVE_COLUMNS.filter(hasRallyField);
const fetchFields = rallyCols.map((c) => c.rallyField);

// Multi‐page fetch for Initiative
export const fetchAllInitiatives = async (): Promise<Initiative[]> => {
  const pageSize = 200; // WSAPI max page-size
  let start = 1; // Rally is 1-based
  let allInitiatives: Initiative[] = [];
  let totalResultCount = Infinity;

  while (allInitiatives.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Initiative",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      workspaceScopeDown: true, // include child projects if needed
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) break;

    // Need to figure out how to handle Tags
    // Log them for debugging
    logger.debug(`Fetched ${Results.length} initiatives from Rally`);

    const pageInitiative: Initiative[] = transformResultsToInitiatives(Results);

    allInitiatives = allInitiatives.concat(pageInitiative);
    start += Results.length;
  }

  return allInitiatives;
};

export const fetchInitiativesSinceLastSync = async (
  lastSyncDate: Date
): Promise<Initiative[]> => {
  if (!lastSyncDate) {
    logger.info(
      "No lastSyncDate provided, returning empty array for initiatives."
    );
    return [];
  }

  const query = lastSyncDate
    ? `(LastUpdateDate > "${lastSyncDate.toISOString()}")`
    : undefined;

  const pageSize = 200; // WSAPI max page-size
  let start = 1; // Rally is 1-based
  let initiativesToUpdate: Initiative[] = [];
  let totalResultCount = Infinity;

  while (initiativesToUpdate.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Initiative",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      query,
      workspaceScopeDown: true, // include child projects if needed
      workspaceScopeUp: true,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) break;

    // Need to figure out how to handle Tags
    // Log them for debugging
    logger.debug(
      `Fetched ${Results.length} initiatives since last sync from Rally`
    );

    const pageInitiative: Initiative[] = transformResultsToInitiatives(Results);

    initiativesToUpdate = initiativesToUpdate.concat(pageInitiative);
    start += Results.length;
  }

  return initiativesToUpdate;
};

function transformResultsToInitiatives(Results: any) {
  Results.forEach((item: any) => {
    if (item.CreatedBy) item.CreatedBy = item.CreatedBy._refObjectName;
    if (item.Owner) item.Owner = item.Owner._refObjectName;
    if (item.Project) item.Project = item.Project.ObjectID;
    if (item.State) item.State = item.State._refObjectName;
    if (item.Parent) item.Parent = item.Parent.ObjectID;
    if (item._type) item._type = "Initiative";
    if (item.Tags && Array.isArray(item.Tags._tagsNameArray)) {
      // map the _tagsNameArray down to just the Name string
      item.Tags = item.Tags._tagsNameArray.map(
        (tag: { Name: any }) => tag.Name
      );
    } else {
      item.Tags = [];
    }
  });

  /*
  // what tag name array looks like:
    "_tagsNameArray": [
      {
        "Name": "Barter Agreement",
        "_ref": "/tag/645495860199"
      }
    ],
  
  */
  const pageInitiative: Initiative[] = Results.map((item: any) => ({
    Name: item.Name,
    ObjectID: item.ObjectID,
    CreationDate: item.CreationDate ? new Date(item.CreationDate) : null,
    CreatedBy: item.CreatedBy ?? null,
    Parent: item.Parent ?? null,
    State: item.State ?? null,
    FormattedID: item.FormattedID ?? null,
    Owner: item.Owner ?? null,
    c_HourlyRate: item.c_HourlyRate ?? null,
    Project: item.Project ?? null,
    c_VoluntarySpend: item.c_VoluntarySpend ?? false,
    c_FixedBidRate: item.c_FixedBidRate ?? null,
    Tags: item.Tags ?? [],
    c_QuickbooksCustomerNameID: item.c_QuickbooksCustomerNameID ?? null,
    c_QuickbooksServices: item.c_QuickbooksServices ?? null,
    LastUpdateDate: item.LastUpdateDate ? new Date(item.LastUpdateDate) : null,
    _type: "Initiative",
  }));
  return pageInitiative;
}
