import sql from "mssql";
import { Project } from "../apis/projects";
import { ColumnDef } from "./COLUMN_TYPE";

export const PROJECT_COLUMNS: ColumnDef<Project>[] = [
  {
    name: "rally_object_id",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: false },
    rallyField: "ObjectID",
    getValue: (project) => project.ObjectID,
  },
  {
    name: "name",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "Name",
    getValue: (project) => project.Name || "",
  },
  {
    name: "created_at",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: false },
    getValue: (project, now) => project.CreatedAt || now,
  },
  {
    name: "updated_at",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: false },
    getValue: (project, now) => project.UpdatedAt || now,
  },
  {
    name: "last_update_date",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: true },
    rallyField: "LastUpdateDate",
    getValue: (comp) => comp.LastUpdateDate ?? null,
  },
];
