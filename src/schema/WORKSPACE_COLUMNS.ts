import { Workspace } from "../apis/workspaces";
import { ColumnDef } from "./COLUMN_TYPE";

export const WORKSPACE_COLUMNS: ColumnDef<Workspace>[] = [
  {
    name: "rally_object_id",
    type: "BIGINT", // MySQL's 64-bit integer type
    options: { nullable: false },
    rallyField: "ObjectID",
    getValue: (workspace) => workspace.ObjectID,
  },
  {
    name: "name",
    type: "VARCHAR(255)", // MySQL's string type for up to 255 chars
    options: { nullable: false },
    rallyField: "Name",
    getValue: (workspace) => workspace.Name || "",
  },
  {
    name: "created_at",
    type: "DATETIME", // MySQL's date+time type
    options: { nullable: false },
    getValue: (_, now) => now,
  },
  {
    name: "updated_at",
    type: "DATETIME",
    options: { nullable: false },
    getValue: (_, now) => now,
  },
];
