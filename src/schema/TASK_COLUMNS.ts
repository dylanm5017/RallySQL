import sql from "mssql";
import { Task } from "../apis/tasks";

/*
 tvp.columns.add("rally_object_id", sql.BigInt, { nullable: false });
  tvp.columns.add("name", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("rally_formatted_id", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("TimeSpent", sql.Decimal(18, 2), { nullable: true });
  tvp.columns.add("Estimate", sql.Decimal(18, 2), { nullable: true });
  tvp.columns.add("ToDo", sql.Decimal(18, 2), { nullable: true });
  tvp.columns.add("WorkProduct", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("CreatedBy", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("Project", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("State", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("Iteration", sql.NVarChar(255), { nullable: true });
  tvp.columns.add("c_Billable", sql.Bit, { nullable: true });
  tvp.columns.add("c_Meeting", sql.Bit, { nullable: true });
  tvp.columns.add("created_at", sql.DateTime2, {
    nullable: false,
  });
  tvp.columns.add("updated_at", sql.DateTime2, {
    nullable: false,
  });
*/

// Define the columns for the Task table based on the above schema
export const TASK_COLUMNS: Array<{
  name: string;
  type: any;
  options?: sql.IColumnOptions;
  getValue: (task: Task, now: Date) => any;
}> = [
  {
    name: "rally_object_id",
    type: sql.BigInt,
    options: { nullable: false },
    getValue: (task) => task.ObjectID,
  },
  {
    name: "name",
    type: sql.NVarChar(255),
    options: { nullable: false },
    getValue: (task) => task.Name || "",
  },
  {
    name: "rally_formatted_id",
    type: sql.NVarChar(255),
    options: { nullable: false },
    getValue: (task) => task.FormattedID || "",
  },
  {
    name: "TimeSpent",
    type: sql.Decimal(18, 2),
    options: { nullable: true },
    getValue: (task) => task.TimeSpent ?? null,
  },
  {
    name: "Estimate",
    type: sql.Decimal(18, 2),
    options: { nullable: true },
    getValue: (task) => task.Estimate ?? null,
  },
  {
    name: "ToDo",
    type: sql.Decimal(18, 2),
    options: { nullable: true },
    getValue: (task) => task.ToDo ?? null,
  },
  {
    name: "WorkProduct",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (task) => task.WorkProduct ?? null,
  },
  {
    name: "CreatedBy",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (task) => task.CreatedBy ?? null,
  },
  {
    name: "Project",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (task) => task.Project ?? null,
  },
  {
    name: "State",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (task) => task.State ?? null,
  },
  {
    name: "Iteration",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (task) => task.Iteration ?? null,
  },
  {
    name: "c_Billable",
    type: sql.Bit,
    options: { nullable: true },
    getValue: (task) => task.c_Billable ?? null,
  },
  {
    name: "c_Meeting",
    type: sql.Bit,
    options: { nullable: true },
    getValue: (task) => task.c_Meeting ?? null,
  },
  {
    name: "created_at",
    type: sql.DateTime2,
    options: { nullable: false },
    getValue: (task, now) => task.CreatedAt || now,
  },
  {
    name: "updated_at",
    type: sql.DateTime2,
    options: { nullable: false },
    getValue: (task, now) => task.UpdatedAt || now,
  },
];
