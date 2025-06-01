import sql from "mssql";
import { Task } from "../apis/tasks";
import { ColumnDef } from "./COLUMN_TYPE";

// Define the columns for the Task table based on the above schema
export const TASK_COLUMNS: ColumnDef<Task>[] = [
  {
    name: "rally_object_id",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: false },
    rallyField: "ObjectID",
    getValue: (task) => task.ObjectID,
  },
  {
    name: "name",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "Name",
    getValue: (task) => task.Name || "",
  },
  {
    name: "rally_formatted_id",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "FormattedID",
    getValue: (task) => task.FormattedID || "",
  },
  {
    name: "TimeSpent",
    type: sql.Decimal(18, 2),
    sqlType: "DECIMAL(18, 2)",
    options: { nullable: true },
    rallyField: "TimeSpent",
    getValue: (task) => task.TimeSpent ?? null,
  },
  {
    name: "Estimate",
    type: sql.Decimal(18, 2),
    sqlType: "DECIMAL(18, 2)",
    options: { nullable: true },
    rallyField: "Estimate",
    getValue: (task) => task.Estimate ?? null,
  },
  {
    name: "ToDo",
    type: sql.Decimal(18, 2),
    sqlType: "DECIMAL(18, 2)",
    options: { nullable: true },
    rallyField: "ToDo",
    getValue: (task) => task.ToDo ?? null,
  },
  {
    name: "WorkProduct",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: true },
    rallyField: "WorkProduct",
    getValue: (task) => task.WorkProduct ?? null,
  },
  {
    name: "CreatedBy",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "CreatedBy",
    getValue: (task) => task.CreatedBy ?? null,
  },
  {
    name: "Project",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: true },
    rallyField: "Project",
    getValue: (task) => task.Project ?? null,
  },
  {
    name: "State",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "State",
    getValue: (task) => task.State ?? null,
  },
  {
    name: "Iteration",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "Iteration",
    getValue: (task) => task.Iteration ?? null,
  },
  {
    name: "c_Billable",
    type: sql.Bit,
    sqlType: "BIT",
    options: { nullable: true },
    rallyField: "c_Billable",
    getValue: (task) => task.c_Billable ?? null,
  },
  {
    name: "c_Meeting",
    type: sql.Bit,
    sqlType: "BIT",
    options: { nullable: true },
    rallyField: "c_Meeting",
    getValue: (task) => task.c_Meeting ?? null,
  },
  {
    name: "created_at",
    type: sql.DateTime2(7),
    sqlType: "DATETIME2(7)",
    options: { nullable: false },
    getValue: (task, now) => task.CreatedAt || now,
  },
  {
    name: "updated_at",
    type: sql.DateTime2(7),
    sqlType: "DATETIME2(7)",
    options: { nullable: false },
    getValue: (task, now) => task.UpdatedAt || now,
  },
  {
    name: "last_update_date",
    type: sql.DateTime2(7),
    sqlType: "DateTime2(7)",
    options: { nullable: true },
    rallyField: "LastUpdateDate",
    getValue: (task) => task.LastUpdateDate ?? null,
  },
  {
    name: "_type",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "_type",
    getValue: (task) => task._type || "",
  },
  {
    name: "Owner",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "Owner",
    getValue: (task) => task.Owner ?? null,
  },
  {
    name: "tags",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "Tags",
    getValue: (task) => {
      if (!task.Tags || task.Tags.length === 0) {
        return null;
      }
      // task.Tags is ["Barter Agreement", "Foo", "…"]
      return task.Tags.join(",");
    },
  },
];
