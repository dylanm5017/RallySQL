import sql from "mssql";
import { Feature } from "../apis/features";
import { safeString } from "../scripts/utils/stringUtils";
import { ColumnDef } from "./COLUMN_TYPE";

export const FEATURE_COLUMNS: ColumnDef<Feature>[] = [
  {
    name: "rally_object_id",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: false },
    rallyField: "ObjectID",
    getValue: (feature) => feature.ObjectID,
  },
  {
    name: "name",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "Name",
    getValue: (feature) => safeString(feature.Name, 255)!,
  },
  {
    name: "description",
    type: sql.NVarChar(sql.MAX),
    sqlType: "NVARCHAR(MAX)",
    options: { nullable: true },
    rallyField: "Description",
    getValue: (feature) => safeString(feature.Description),
  },
  {
    name: "rally_formatted_id",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "FormattedID",
    getValue: (feature) => safeString(feature.FormattedID, 255)!,
  },
  {
    name: "workspace",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: true },
    rallyField: "Workspace",
    getValue: (feature) => feature.Workspace ?? null,
  },
  {
    name: "project",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: true },
    rallyField: "Project",
    getValue: (feature) => feature.Project ?? null,
  },
  {
    name: "created_by",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "CreatedBy",
    getValue: (feature) => safeString(feature.CreatedBy, 255),
  },
  {
    name: "owner",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "Owner",
    getValue: (feature) => safeString(feature.Owner, 255),
  },
  {
    name: "planned_start_date",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: true },
    rallyField: "PlannedStartDate",
    getValue: (feature) => feature.PlannedStartDate ?? null,
  },
  {
    name: "planned_end_date",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: true },
    rallyField: "PlannedEndDate",
    getValue: (feature) => feature.PlannedEndDate ?? null,
  },
  {
    name: "quickbooks_customer_name_id",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "c_QuickbooksCustomerNameID",
    getValue: (feature) => safeString(feature.c_QuickbooksCustomerNameID, 255),
  },
  {
    name: "quickbooks_services",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "c_QuickbooksServices",
    getValue: (feature) => safeString(feature.c_QuickbooksServices, 255),
  },
  {
    name: "sow_expiration",
    type: sql.DateTime2,
    options: { nullable: true },
    rallyField: "c_SOWExpiration",
    getValue: (feature) => feature.c_SOWExpiration ?? null,
  },
  {
    name: "state",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "State",
    getValue: (feature) => safeString(feature.State, 255),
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
    name: "parent",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: true },
    rallyField: "Parent",
    getValue: (feature) => feature.Parent ?? null,
  },
  {
    name: "last_update_date",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: true },
    rallyField: "LastUpdateDate",
    getValue: (feature) => feature.LastUpdateDate ?? null,
  },
  {
    name: "_type",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "_type",
    getValue: (feature) => feature._type || "",
  },
  {
    name: "tags",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "Tags",
    getValue: (feature) => {
      if (!feature.Tags || feature.Tags.length === 0) {
        return null;
      }
      // feature.Tags is ["Barter Agreement", "Foo", "…"]
      return feature.Tags.join(",");
    },
  },
];
