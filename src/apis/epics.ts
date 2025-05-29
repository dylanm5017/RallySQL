import rallyClient from "../clients/rallyClient";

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
}

// Fetch the first 10 epics, no filters
export const fetchEpics = async (): Promise<Epic[]> => {
  const { Results } = await rallyClient.query({
    type: "PortfolioItem/Epic",
    fetch: [
      "Name",
      "ObjectID",
      "CreationDate",
      "Workspace",
      "CreatedBy",
      "Description",
      "FormattedID",
      "LastUpdateDate",
      "Owner",
      "Project",
      "State",
      "PlannedEndDate",
      "PlannedStartDate",
      "c_ClientPreSubContractRate",
      "c_FixedBidRate",
      "c_HourlyRate",
      "c_MSA",
      "c_NDA",
      "c_QuickbooksCustomerNameID",
      "c_QuickbooksServices",
      "c_SOWExpiration",
      "c_TargetBillHours",
      "Parent",
    ],
    limit: 10,
  });

  // Flatten nested objects
  Results.forEach((item: any) => {
    if (item.Workspace) item.Workspace = item.Workspace.ObjectID;
    if (item.CreatedBy) item.CreatedBy = item.CreatedBy._refObjectName;
    if (item.Owner) item.Owner = item.Owner._refObjectName;
    if (item.Project) item.Project = item.Project.ObjectID;
    if (item.State) item.State = item.State._refObjectName;
    if (item.Parent) item.Parent = item.Parent.ObjectID;
  });

  return Results.map(
    (item: any) =>
      ({
        Name: item.Name,
        ObjectID: item.ObjectID,
        CreationDate: item.CreationDate
          ? new Date(item.CreationDate)
          : undefined,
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
      } as Epic)
  );
};

// Multi‐page fetch for Epics
export const fetchAllEpics = async (): Promise<Epic[]> => {
  const pageSize = 200; // WSAPI max page-size
  let start = 1; // Rally is 1-based
  let allEpics: Epic[] = [];
  let totalResultCount = Infinity;

  while (allEpics.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Epic",
      fetch: [
        "Name",
        "ObjectID",
        "CreationDate",
        "Workspace",
        "CreatedBy",
        "Description",
        "FormattedID",
        "LastUpdateDate",
        "Owner",
        "Project",
        "State",
        "PlannedEndDate",
        "PlannedStartDate",
        "c_ClientPreSubContractRate",
        "c_FixedBidRate",
        "c_HourlyRate",
        "c_MSA",
        "c_NDA",
        "c_QuickbooksCustomerNameID",
        "c_QuickbooksServices",
        "c_SOWExpiration",
        "c_TargetBillHours",
        "Parent",
      ],
      pagesize: pageSize,
      limit: 100000,
      start,
      workspaceScopeDown: true, // include child projects if needed
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) break;

    Results.forEach((item: any) => {
      if (item.Workspace) item.Workspace = item.Workspace.ObjectID;
      if (item.CreatedBy) item.CreatedBy = item.CreatedBy._refObjectName;
      if (item.Owner) item.Owner = item.Owner._refObjectName;
      if (item.Project) item.Project = item.Project.ObjectID;
      if (item.State) item.State = item.State._refObjectName;
      if (item.Parent) item.Parent = item.Parent.ObjectID;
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
    }));

    allEpics = allEpics.concat(pageEpics);
    start += Results.length;
  }

  return allEpics;
};
