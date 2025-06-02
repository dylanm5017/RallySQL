import { Feature } from "../apis/features";
import { Story } from "../apis/stories";
import { ColumnDef } from "./COLUMN_TYPE";

export const STORY_COLUMNS: ColumnDef<Story>[] = [
  {
    name: "rally_object_id",
    type: "BIGINT",
    sqlType: "BIGINT",
    options: { nullable: false },
    rallyField: "ObjectID",
    getValue: (story) => story.ObjectID,
  },
  {
    name: "name",
    type: "VARCHAR(255)",
    sqlType: "VARCHAR(255)",
    options: { nullable: false },
    rallyField: "Name",
    getValue: (story) => story.Name || "",
  },
  {
    name: "_type",
    type: "VARCHAR(255)",
    sqlType: "VARCHAR(255)",
    options: { nullable: false },
    rallyField: "_type",
    getValue: (story) => story._type || "",
  },
  {
    name: "rally_formatted_id",
    type: "VARCHAR(255)",
    sqlType: "VARCHAR(255)",
    options: { nullable: false },
    rallyField: "FormattedID",
    getValue: (story) => story.FormattedID || "",
  },
  {
    name: "created_at",
    type: "DATETIME",
    sqlType: "DATETIME",
    options: { nullable: false },
    getValue: (story, now) => story.CreatedAt || now,
  },
  {
    name: "updated_at",
    type: "DATETIME",
    sqlType: "DATETIME",
    options: { nullable: false },
    getValue: (story, now) => story.UpdatedAt || now,
  },
  {
    name: "UnifiedParent",
    type: "BIGINT",
    sqlType: "BIGINT",
    options: { nullable: true },
    rallyField: "UnifiedParent.ObjectID" as any,
    getValue: (story) => story.UnifiedParent || null,
  },
  {
    name: "project",
    type: "BIGINT",
    sqlType: "BIGINT",
    options: { nullable: true },
    rallyField: "Project",
    getValue: (story) => story.Project || null,
  },
  {
    name: "last_update_date",
    type: "DATETIME",
    sqlType: "DATETIME",
    options: { nullable: true },
    rallyField: "LastUpdateDate",
    getValue: (story) => story.LastUpdateDate ?? null,
  },
  {
    name: "tags",
    type: "VARCHAR(255)",
    sqlType: "VARCHAR(255)",
    options: { nullable: true },
    rallyField: "Tags",
    getValue: (story) => {
      if (!story.Tags || story.Tags.length === 0) {
        return null;
      }
      return story.Tags.join(",");
    },
  },
  {
    name: "Iteration",
    type: "VARCHAR(255)",
    sqlType: "VARCHAR(255)",
    options: { nullable: true },
    rallyField: "Iteration",
    getValue: (story) => story.Iteration ?? null,
  },
  {
    name: "Owner",
    type: "VARCHAR(255)",
    sqlType: "VARCHAR(255)",
    options: { nullable: true },
    rallyField: "Owner",
    getValue: (task) => task.Owner ?? null,
  },
];
