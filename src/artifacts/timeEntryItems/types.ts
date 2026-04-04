export type RallyTimeEntryItemRef = {
  ObjectID?: number;
  _refObjectName?: string;
};

export type RallyTimeEntryItemRaw = {
  ObjectID: number;
  User?: RallyTimeEntryItemRef | null;
  WorkProduct?: RallyTimeEntryItemRef | null;
  Task?: RallyTimeEntryItemRef | null;
  Project?: RallyTimeEntryItemRef | null;
  WeekStartDate?: string | Date | null;
  LastUpdateDate?: string | Date | null;
  _type?: string;
};

export type MappedTimeEntryItem = {
  rallyObjectId: number;
  userName: string | null;
  workProductObjectId: number | null;
  taskObjectId: number | null;
  projectObjectId: number | null;
  weekStartDate: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  lastUpdateDate: Date | null;
  type: string;
};

export type TimeEntryItemMysqlRow = {
  rally_object_id: number;
  User: string | null;
  WorkProduct: number | null;
  Task: number | null;
  Project: number | null;
  WeekStartDate: Date | null;
  created_at: Date;
  updated_at: Date;
  last_update_date: Date | null;
  _type: string;
};
