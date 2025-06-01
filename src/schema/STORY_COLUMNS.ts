import sql from "mssql";
import { Feature } from "../apis/features";
import { Story } from "../apis/stories";
import { ColumnDef } from "./COLUMN_TYPE";

/*  tvp.columns.add("rally_object_id", sql.BigInt, { nullable: false });
  tvp.columns.add("name", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("_type", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("rally_formatted_id", sql.NVarChar(255), { nullable: false });
  tvp.columns.add("created_at", sql.DateTime2, {
    nullable: false,
  });
  tvp.columns.add("updated_at", sql.DateTime2, {
    nullable: false,
  });
*/

export const STROY_COLUMNS: ColumnDef<Story>[] = [
  {
    name: "rally_object_id",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: false },
    rallyField: "ObjectID",
    getValue: (story) => story.ObjectID,
  },
  {
    name: "name",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "Name",
    getValue: (story) => story.Name || "",
  },
  {
    name: "_type",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "_type",
    getValue: (story) => story._type || "",
  },
  {
    name: "rally_formatted_id",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "FormattedID",
    getValue: (story) => story.FormattedID || "",
  },
  {
    name: "created_at",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: false },
    getValue: (story, now) => story.CreatedAt || now,
  },
  {
    name: "updated_at",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: false },
    getValue: (story, now) => story.UpdatedAt || now,
  },
  {
    name: "UnifiedParent", //todo issue getting parent ID from story, look at actual object to see how to fix
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: true },
    rallyField: "UnifiedParent.ObjectID" as any, // Not an explicit key in Story, but needed to get Parent ID
    getValue: (story) => story.UnifiedParent || null,
  },
  {
    name: "project",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: true },
    rallyField: "Project",
    getValue: (story) => story.Project || null,
  },
  {
    name: "last_update_date",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: true },
    rallyField: "LastUpdateDate",
    getValue: (story) => story.LastUpdateDate ?? null,
  },
  {
    name: "tags",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "Tags",
    getValue: (story) => {
      if (!story.Tags || story.Tags.length === 0) {
        return null;
      }
      // epic.Tags is ["Barter Agreement", "Foo", "…"]
      return story.Tags.join(",");
    },
  },
  {
    name: "Iteration",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "Iteration",
    getValue: (story) => story.Iteration ?? null,
  },
  {
    name: "Owner",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "Owner",
    getValue: (task) => task.Owner ?? null,
  },
];
