import { Project } from "../apis/projects";
import { ColumnDef } from "./COLUMN_TYPE";

export const PROJECT_COLUMNS: ColumnDef<Project>[] = [
  {
    name: "rally_object_id",
    type: "BIGINT", // MySQL 64-bit integer
    sqlType: "BIGINT",
    options: { nullable: false },
    rallyField: "ObjectID",
    getValue: (project) => project.ObjectID,
  },
  {
    name: "name",
    type: "VARCHAR(255)", // MySQL variable-length string
    sqlType: "VARCHAR(255)",
    options: { nullable: false },
    rallyField: "Name",
    getValue: (project) => project.Name || "",
  },
  {
    name: "created_at",
    type: "DATETIME", // MySQL date-time type
    sqlType: "DATETIME",
    options: { nullable: false },
    getValue: (project, now) => project.CreatedAt || now,
  },
  {
    name: "updated_at",
    type: "DATETIME",
    sqlType: "DATETIME",
    options: { nullable: false },
    getValue: (project, now) => project.UpdatedAt || now,
  },
];
