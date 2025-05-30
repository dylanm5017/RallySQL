import sql from "mssql";
import { Workspace } from "../apis/workspaces";
import { ColumnDef } from "./COLUMN_TYPE";

export const SQL_CREATE_WORKSPACE_TABLE = `
        CREATE TABLE [rally].[Workspaces] (
          [rally_object_id] BIGINT NOT NULL,
          [name] NVARCHAR(255) NOT NULL,
          [created_at] DATETIME2 NOT NULL,
          [updated_at] DATETIME2 NOT NULL,
          PRIMARY KEY ([rally_object_id])
        )`;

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
];
