import sql from "mssql";
import { Feature } from "../apis/features";
import { safeString } from "../utils/stringUtils";

export const FEATURE_COLUMNS: Array<{
  name: string;
  type: any;
  options?: sql.IColumnOptions;
  getValue: (feature: Feature, now: Date) => any;
}> = [
  {
    name: "rally_object_id",
    type: sql.BigInt,
    options: { nullable: false },
    getValue: (feature) => feature.ObjectID,
  },
  {
    name: "name",
    type: sql.NVarChar(255),
    options: { nullable: false },
    getValue: (feature) => safeString(feature.Name, 255)!,
  },
  {
    name: "description",
    type: sql.NVarChar(sql.MAX),
    getValue: (feature) => safeString(feature.Description),
  },
  {
    name: "rally_formatted_id",
    type: sql.NVarChar(255),
    options: { nullable: false },
    getValue: (feature) => safeString(feature.FormattedID, 255)!,
  },
  {
    name: "workspace",
    type: sql.BigInt,
    options: { nullable: true },
    getValue: (feature) => feature.Workspace ?? null,
  },
  {
    name: "project",
    type: sql.BigInt,
    options: { nullable: true },
    getValue: (feature) => feature.Project ?? null,
  },
  {
    name: "created_by",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (feature) => safeString(feature.CreatedBy, 255),
  },
  {
    name: "owner",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (feature) => safeString(feature.Owner, 255),
  },
  {
    name: "planned_start_date",
    type: sql.DateTime2,
    options: { nullable: true },
    getValue: (feature) => feature.PlannedStartDate ?? null,
  },
  {
    name: "planned_end_date",
    type: sql.DateTime2,
    options: { nullable: true },
    getValue: (feature) => feature.PlannedEndDate ?? null,
  },
  {
    name: "quickbooks_customer_name_id",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (feature) => safeString(feature.c_QuickbooksCustomerNameID, 255),
  },
  {
    name: "quickbooks_services",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (feature) => safeString(feature.c_QuickbooksServices, 255),
  },
  {
    name: "sow_expiration",
    type: sql.DateTime2,
    options: { nullable: true },
    getValue: (feature) => feature.c_SOWExpiration ?? null,
  },
  {
    name: "state",
    type: sql.NVarChar(255),
    options: { nullable: true },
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
];
