import rallyClient from "../clients/rallyClient";

// Define types for just the fields you need

export interface Task {
  Name: string;
  ObjectID: number;
  FormattedID: string;
  TimeSpent: number;
  Estimate: number;
  ToDo: number;
  WorkProduct: string;
  CreatedBy: string;
  Project?: string;
  State?: string;
  Iteration?: string;
  c_Billable: boolean;
  c_Meeting: boolean;
  CreatedAt?: Date;
  UpdatedAt?: Date;
}

// Fetch the first 10 stories, no filters
export const fetchTasks = async (): Promise<Task[]> => {
  const { Results } = await rallyClient.query({
    type: "task",
    fetch: [
      "Name",
      "ObjectID",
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
    ],
    limit: 1,
  });

  // Need to Destructure the WorkProduct to get the FormattedID
  Results.forEach((item: any) => {
    if (item?.WorkProduct) {
      item.WorkProduct = item.WorkProduct.FormattedID;
    }
  });

  // Need to Destructure the CreatedBy to get the DisplayName
  Results.forEach((item: any) => {
    if (item?.CreatedBy) {
      item.CreatedBy = item.CreatedBy._refObjectName;
    }
  });

  // Need to Destructure the Project to get the name
  Results.forEach((item: any) => {
    if (item?.Project) {
      item.Project = item.Project._refObjectName;
    }
  });

  // Need to Destructure the Iteration to get the name
  Results.forEach((item: any) => {
    if (item?.Iteration) {
      item.Iteration = item.Iteration._refObjectName;
    }
  });

  return Results.map(
    (item: any) =>
      ({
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
      } as Task)
  );
};

// Multi‐page fetch for Tasks
export const fetchAllTasks = async (): Promise<Task[]> => {
  const pageSize = 200; // WSAPI v1.x max page-size
  let start = 1; // Rally is 1-based
  let allTasks: Task[] = [];
  let totalResultCount = Infinity;

  while (allTasks.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "task",
      fetch: [
        "Name",
        "ObjectID",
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
      ],
      pagesize: pageSize,
      limit: 100000, // ensure the toolkit will keep paging
      start,
      workspaceScopeDown: true, // include child projects if needed
    });

    // on first iteration this tells us how many there really are
    totalResultCount = TotalResultCount;

    // if for some reason WSAPI returns zero, bail out
    if (Results.length === 0) break;

    // fix up nested refs
    Results.forEach((item: any) => {
      if (item.WorkProduct) item.WorkProduct = item.WorkProduct.FormattedID;
      if (item.CreatedBy) item.CreatedBy = item.CreatedBy._refObjectName;
      if (item.Project) item.Project = item.Project._refObjectName;
      if (item.Iteration) item.Iteration = item.Iteration._refObjectName;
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
    }));

    allTasks = allTasks.concat(pageTasks);
    start += Results.length; // advance by however many you actually got back
  }

  return allTasks;
};
