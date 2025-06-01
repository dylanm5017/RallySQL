import rallyClient from "../clients/rallyClient";
import { ColumnDef } from "../schema/COLUMN_TYPE";
import { EPIC_COLUMNS } from "../schema/EPIC_COLUMNS";
import logger from "../scripts/logger";

// Define types or interfaces for better type safety
export interface Epic {
  Name: string;
  ObjectID: number;
  CreationDate?: Date;
  Workspace?: number;
  CreatedBy?: string;
  Description?: string;
  FormattedID?: string;
  LastUpdateDate?: Date;
  Owner?: string;
  Project?: number;
  State?: string;
  PlannedEndDate?: Date;
  PlannedStartDate?: Date;
  c_ClientPreSubContractRate?: number;
  c_FixedBidRate?: number;
  c_HourlyRate?: number;
  c_MSA?: string;
  c_NDA?: string;
  c_QuickbooksCustomerNameID?: string;
  c_QuickbooksServices?: string;
  c_SOWExpiration?: Date;
  c_TargetBillHours?: number;
  Parent?: number;
  _type?: string;
  Tags?: string[];
}

function hasRallyField(
  col: ColumnDef<Epic>
): col is ColumnDef<Epic> & { rallyField: keyof Epic } {
  return typeof col.rallyField === "string";
}

const rallyCols = EPIC_COLUMNS.filter(hasRallyField);
const fetchFields = rallyCols.map((c) => c.rallyField);

// Multi‐page fetch for Epics
export const fetchAllEpics = async (): Promise<Epic[]> => {
  const pageSize = 200; // WSAPI max page-size
  let start = 1; // Rally is 1-based
  let allEpics: Epic[] = [];
  let totalResultCount = Infinity;

  while (allEpics.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Epic",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: 100000,
      start,
      workspaceScopeDown: true, // include child projects if needed
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) break;

    const pageEpics: Epic[] = transformResultsToEpics(Results);

    allEpics = allEpics.concat(pageEpics);
    start += Results.length;
  }

  return allEpics;
};

export const fetchEpicsSinceLastSync = async (
  lastSyncDate: Date
): Promise<Epic[]> => {
  if (!lastSyncDate) {
    logger.info("No last sync date provided, skipping epic fetch.");
    return [];
  }

  const query = lastSyncDate
    ? `(LastUpdateDate > "${lastSyncDate.toISOString()}")`
    : undefined;

  const pageSize = 200; // WSAPI max page-size
  let start = 1; // Rally is 1-based
  let epicsToUpdate: Epic[] = [];
  let totalResultCount = Infinity;

  while (epicsToUpdate.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Epic",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: 100000,
      start,
      query,
      workspaceScopeDown: true, // include child projects if needed
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) break;

    const pageEpics: Epic[] = transformResultsToEpics(Results);

    epicsToUpdate = epicsToUpdate.concat(pageEpics);
    start += Results.length;
  }

  return epicsToUpdate;
};

function transformResultsToEpics(Results: any) {
  Results.forEach((item: any) => {
    if (item.Workspace) item.Workspace = item.Workspace.ObjectID;
    if (item.CreatedBy) item.CreatedBy = item.CreatedBy._refObjectName;
    if (item.Owner) item.Owner = item.Owner._refObjectName;
    if (item.Project) item.Project = item.Project.ObjectID;
    if (item.State) item.State = item.State._refObjectName;
    if (item.Parent) item.Parent = item.Parent.ObjectID;
    if (item._type) item._type = "Epic";
    if (item.Tags && Array.isArray(item.Tags._tagsNameArray)) {
      // map the _tagsNameArray down to just the Name string
      item.Tags = item.Tags._tagsNameArray.map(
        (tag: { Name: any }) => tag.Name
      );
    } else {
      item.Tags = [];
    }
  });

  const pageEpics: Epic[] = Results.map((item: any) => ({
    Name: item.Name,
    ObjectID: item.ObjectID,
    CreationDate: item.CreationDate ? new Date(item.CreationDate) : undefined,
    Workspace: item.Workspace,
    CreatedBy: item.CreatedBy,
    Description: item.Description,
    FormattedID: item.FormattedID,
    LastUpdateDate: item.LastUpdateDate
      ? new Date(item.LastUpdateDate)
      : undefined,
    Owner: item.Owner,
    Project: item.Project,
    State: item.State,
    PlannedStartDate: item.PlannedStartDate
      ? new Date(item.PlannedStartDate)
      : undefined,
    PlannedEndDate: item.PlannedEndDate
      ? new Date(item.PlannedEndDate)
      : undefined,
    c_ClientPreSubContractRate: item.c_ClientPreSubContractRate,
    c_FixedBidRate: item.c_FixedBidRate,
    c_HourlyRate: item.c_HourlyRate,
    c_MSA: item.c_MSA,
    c_NDA: item.c_NDA,
    c_QuickbooksCustomerNameID: item.c_QuickbooksCustomerNameID,
    c_QuickbooksServices: item.c_QuickbooksServices,
    c_SOWExpiration: item.c_SOWExpiration
      ? new Date(item.c_SOWExpiration)
      : undefined,
    c_TargetBillHours: item.c_TargetBillHours,
    Parent: item.Parent,
    _type: "Epic",
    Tags: item.Tags ?? [],
  }));
  return pageEpics;
}
