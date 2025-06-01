import rallyClient from "../clients/rallyClient";
import { ColumnDef } from "../schema/COLUMN_TYPE";
import { COMPANY_COLUMNS } from "../schema/COMPANY_COLUMNS";

// Define types or interfaces for better type safety
export interface Company {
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
  c_MSA?: boolean;
  c_QuickbooksCustomerNameID?: string;
  c_QuickbooksServices?: string;
  c_SOWExpiration?: Date;
  c_SprintlyBillTarget?: number;
  c_TargetBillHours?: number;
  c_VoluntarySpend?: boolean;
  _type?: string; // Optional field for type
}

function hasRallyField(
  col: ColumnDef<Company>
): col is ColumnDef<Company> & { rallyField: keyof Company } {
  return typeof col.rallyField === "string";
}

const rallyCols = COMPANY_COLUMNS.filter(hasRallyField);
const fetchFields = rallyCols.map((c) => c.rallyField);

// Multi‐page fetch for Companies
export const fetchAllCompany = async (): Promise<Company[]> => {
  const pageSize = 200; // WSAPI v1.x max page-size
  let start = 1; // Rally is 1-based
  let allCompanies: Company[] = [];
  let totalResultCount = Infinity;

  while (allCompanies.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Company",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) break;

    // Flatten nested refs
    const pageCompanies: Company[] = transformResultsToCompanies(Results);

    allCompanies = allCompanies.concat(pageCompanies);
    start += Results.length;
  }

  return allCompanies;
};

function transformResultsToCompanies(Results: any) {
  Results.forEach((item: any) => {
    if (item.Workspace) item.Workspace = item.Workspace.ObjectID;
    if (item.CreatedBy) item.CreatedBy = item.CreatedBy._refObjectName;
    if (item.Owner) item.Owner = item.Owner._refObjectName;
    if (item.Project) item.Project = item.Project.ObjectID;
    if (item.State) item.State = item.State._refObjectName;
    if (item._type) item._type = "Feature";
  });

  // Map into Company type
  const pageCompanies: Company[] = Results.map((item: any) => ({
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
    c_QuickbooksCustomerNameID: item.c_QuickbooksCustomerNameID,
    c_QuickbooksServices: item.c_QuickbooksServices,
    c_SOWExpiration: item.c_SOWExpiration
      ? new Date(item.c_SOWExpiration)
      : undefined,
    c_SprintlyBillTarget: item.c_SprintlyBillTarget,
    c_TargetBillHours: item.c_TargetBillHours,
    c_VoluntarySpend: item.c_VoluntarySpend ?? false,
    _type: "Company",
  }));
  return pageCompanies;
}
