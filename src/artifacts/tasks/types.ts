export type RallyTaskRef = {
  ObjectID?: number;
  _refObjectName?: string;
};

export type RallyTaskTag = {
  Name: string;
};

export type RallyTaskTagCollection = {
  _tagsNameArray?: RallyTaskTag[];
};

export type RallyTaskRaw = {
  _refObjectName?: string;
  ObjectID: number;
  FormattedID: string;
  TimeSpent?: number | null;
  Estimate?: number | null;
  ToDo?: number | null;
  WorkProduct?: RallyTaskRef | null;
  CreatedBy?: RallyTaskRef | null;
  Project?: RallyTaskRef | null;
  State?: string | null;
  Iteration?: RallyTaskRef | null;
  c_Billable?: boolean | null;
  c_Meeting?: boolean | null;
  LastUpdateDate?: string | Date | null;
  _type?: string;
  Owner?: RallyTaskRef | null;
  Tags?: RallyTaskTagCollection | null;
};

export type MappedTask = {
  rallyObjectId: number;
  name: string;
  formattedId: string;
  timeSpent: number | null;
  estimate: number | null;
  toDo: number | null;
  workProductObjectId: number | null;
  createdByName: string | null;
  projectObjectId: number | null;
  state: string | null;
  iterationName: string | null;
  billable: boolean | null;
  meeting: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  lastUpdateDate: Date | null;
  type: string;
  ownerName: string | null;
  tags: string[] | null;
};

export type TaskMysqlRow = {
  rally_object_id: number;
  name: string;
  rally_formatted_id: string;
  TimeSpent: number | null;
  Estimate: number | null;
  ToDo: number | null;
  WorkProduct: number | null;
  CreatedBy: string | null;
  Project: number | null;
  State: string | null;
  Iteration: string | null;
  c_Billable: boolean | null;
  c_Meeting: boolean | null;
  created_at: Date;
  updated_at: Date;
  last_update_date: Date | null;
  _type: string;
  Owner: string | null;
  tags: string | null;
};
