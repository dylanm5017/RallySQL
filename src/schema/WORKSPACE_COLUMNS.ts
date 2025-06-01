import sql from "mssql";
import { Workspace } from "../apis/workspaces";
import { ColumnDef } from "./COLUMN_TYPE";

export const WORKSPACE_COLUMNS: ColumnDef<Workspace>[] = [
  {
    name: "rally_object_id",
    type: sql.BigInt,
    options: { nullable: false },
    rallyField: "ObjectID",
    getValue: (workspace) => workspace.ObjectID,
  },
  {
    name: "name",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "Name",
    getValue: (workspace) => workspace.Name || "",
  },
  {
    name: "created_at",
    type: sql.DateTime2,
    options: { nullable: false },
    getValue: (_, now) => now,
  },
  {
    name: "updated_at",
    type: sql.DateTime2,
    options: { nullable: false },
    getValue: (_, now) => now,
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
