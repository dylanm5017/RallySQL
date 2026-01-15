import { TimeEntryValue } from "../apis/timeEntryValues";
import { ColumnDef } from "./COLUMN_TYPE";

export const TIME_ENTRY_VALUE_COLUMNS: ColumnDef<TimeEntryValue>[] = [
  {
    name: "rally_object_id",
    type: "BIGINT",
    sqlType: "BIGINT",
    options: { nullable: false },
    rallyField: "ObjectID",
    getValue: (value) => value.ObjectID,
  },
  {
    name: "TimeEntryItem",
    type: "BIGINT",
    sqlType: "BIGINT",
    options: { nullable: true },
    rallyField: "TimeEntryItem",
    getValue: (value) => value.TimeEntryItem ?? null,
  },
  {
    name: "DateVal",
    type: "DATETIME",
    sqlType: "DATETIME",
    options: { nullable: true },
    rallyField: "DateVal",
    getValue: (value) => value.DateVal ?? null,
  },
  {
    name: "Hours",
    type: "DECIMAL(18,2)",
    sqlType: "DECIMAL(18,2)",
    options: { nullable: true },
    rallyField: "Hours",
    getValue: (value) => value.Hours ?? null,
  },
  {
    name: "created_at",
    type: "DATETIME",
    sqlType: "DATETIME",
    options: { nullable: false },
    getValue: (value, now) => value.CreatedAt || now,
  },
  {
    name: "updated_at",
    type: "DATETIME",
    sqlType: "DATETIME",
    options: { nullable: false },
    getValue: (value, now) => value.UpdatedAt || now,
  },
  {
    name: "last_update_date",
    type: "DATETIME",
    sqlType: "DATETIME",
    options: { nullable: true },
    rallyField: "LastUpdateDate",
    getValue: (value) => value.LastUpdateDate ?? null,
  },
  {
    name: "_type",
    type: "VARCHAR(255)",
    sqlType: "VARCHAR(255)",
    options: { nullable: false },
    rallyField: "_type",
    getValue: (value) => value._type || "",
  },
];
