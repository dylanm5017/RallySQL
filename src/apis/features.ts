import rallyClient from "../clients/rallyClient";

// Define types or interfaces for better type safety
export interface Feature {
  Name: string;
  ObjectID: string;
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
}

// Fetch a list of features, limited to 10
export const fetchFeatures = async (): Promise<Feature[]> => {
  const { Results } = await rallyClient.query({
    type: "PortfolioItem/Feature",
    fetch: [
      "Name",
      "ObjectID",
      "CreationDate",
      "Workspace",
      "Project",
      "CreatedBy",
      "Description",
      "FormattedID",
      "Owner",
      "PlannedStartDate",
      "PlannedEndDate",
      "c_QuickbooksCustomerNameID",
      "c_QuickbooksServices",
      "c_SOWExpiration",
      "State",
    ],
    limit: 10,
  });

  // Flatten nested objects for all results
  Results.forEach((item: any) => {
    if (item.Workspace) item.Workspace = item.Workspace.ObjectID;
    if (item.Project) item.Project = item.Project.ObjectID;
    if (item.CreatedBy) item.CreatedBy = item.CreatedBy._refObjectName;
    if (item.Owner) item.Owner = item.Owner._refObjectName;
    if (item.State) item.State = item.State._refObjectName;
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
      } as Feature)
  );
};

// Multi‐page fetch for Features
export const fetchAllFeatures = async (): Promise<Feature[]> => {
  const pageSize = 200; // WSAPI v1.x max page-size
  let start = 1; // Rally is 1-based
  let allFeatures: Feature[] = [];
  let totalResultCount = Infinity;

  while (allFeatures.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Feature",
      fetch: [
        "Name",
        "ObjectID",
        "CreationDate",
        "Workspace",
        "Project",
        "CreatedBy",
        "Description",
        "FormattedID",
        "Owner",
        "PlannedStartDate",
        "PlannedEndDate",
        "c_QuickbooksCustomerNameID",
        "c_QuickbooksServices",
        "c_SOWExpiration",
        "State",
      ],
      pagesize: pageSize,
      limit: Infinity, // ensure the toolkit will keep paging
      start,
      workspaceScopeDown: true, // include child projects if needed
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) break;

    // Flatten nested refs
    Results.forEach((item: any) => {
      if (item.Workspace) item.Workspace = item.Workspace.ObjectID;
      if (item.Project) item.Project = item.Project.ObjectID;
      if (item.CreatedBy) item.CreatedBy = item.CreatedBy._refObjectName;
      if (item.Owner) item.Owner = item.Owner._refObjectName;
      if (item.State) item.State = item.State._refObjectName;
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
    }));

    allFeatures = allFeatures.concat(pageFeatures);
    start += Results.length;
  }

  return allFeatures;
};
