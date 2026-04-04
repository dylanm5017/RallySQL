export type RallyTimeEntryValueRef = {
  ObjectID?: number;
};

export type RallyTimeEntryValueRaw = {
  ObjectID: number;
  TimeEntryItem?: RallyTimeEntryValueRef | null;
  DateVal?: string | Date | null;
  Hours?: number | null;
  LastUpdateDate?: string | Date | null;
  _type?: string;
};

export type MappedTimeEntryValue = {
  rallyObjectId: number;
  timeEntryItemObjectId: number | null;
  dateVal: Date | null;
  hours: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  lastUpdateDate: Date | null;
  type: string;
};

export type TimeEntryValueMysqlRow = {
  rally_object_id: number;
  TimeEntryItem: number | null;
  DateVal: Date | null;
  Hours: number | null;
  created_at: Date;
  updated_at: Date;
  last_update_date: Date | null;
  _type: string;
};
