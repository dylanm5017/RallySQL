import sql from "mssql";
import { safeString } from "../scripts/utils/stringUtils";
import { ColumnDef } from "./COLUMN_TYPE";
import { Initiative } from "../apis/initiative";

export const INITIATIVE_COLUMNS: ColumnDef<Initiative>[] = [
  {
    name: "rally_object_id",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: false },
    rallyField: "ObjectID",
    getValue: (initiative) => initiative.ObjectID,
  },
  {
    name: "name",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "Name",
    getValue: (initiative) => safeString(initiative.Name, 255)!,
  },
  {
    name: "rally_formatted_id",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "FormattedID",
    getValue: (initiative) => safeString(initiative.FormattedID, 255)!,
  },
  {
    name: "creation_date",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: true },
    rallyField: "CreationDate",
    getValue: (initiative) => initiative.CreationDate ?? null,
  },
  {
    name: "project",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: true },
    rallyField: "Project",
    getValue: (initiative) => initiative.Project ?? null,
  },
  {
    name: "created_by",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "CreatedBy",
    getValue: (initiative) => safeString(initiative.CreatedBy, 255),
  },
  {
    name: "owner",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "Owner",
    getValue: (initiative) => safeString(initiative.Owner, 255),
  },
  {
    name: "c_FixedBidRate",
    type: sql.Decimal(19, 4),
    sqlType: "DECIMAL(19, 4)",
    options: { nullable: true },
    rallyField: "c_FixedBidRate",
    getValue: (initiative) => initiative.c_FixedBidRate ?? null,
  },
  {
    name: "c_HourlyRate",
    type: sql.Decimal(19, 4),
    sqlType: "DECIMAL(19, 4)",
    options: { nullable: true },
    rallyField: "c_HourlyRate",
    getValue: (initiative) => initiative.c_HourlyRate ?? null,
  },
  {
    name: "c_QuickbooksCustomerNameID",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "c_QuickbooksCustomerNameID",
    getValue: (initiative) =>
      safeString(initiative.c_QuickbooksCustomerNameID, 255),
  },
  {
    name: "c_QuickbooksServices",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "c_QuickbooksServices",
    getValue: (initiative) => safeString(initiative.c_QuickbooksServices, 255),
  },
  {
    name: "parent",
    type: sql.BigInt,
    sqlType: "BIGINT",
    options: { nullable: true },
    rallyField: "Parent",
    getValue: (initiative) => initiative.Parent ?? null,
  },
  {
    name: "created_at",
    type: sql.DateTime2,
    options: { nullable: false },
    getValue: (_initiative, now) => now,
  },
  {
    name: "updated_at",
    type: sql.DateTime2,
    options: { nullable: false },
    getValue: (_initiative, now) => now,
  },
  {
    name: "c_VoluntarySpend",
    type: sql.Bit,
    sqlType: "BIT",
    options: { nullable: true },
    rallyField: "c_VoluntarySpend",
    getValue: (initiative) => initiative.c_VoluntarySpend ?? null,
  },
  {
    name: "state",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "State",
    getValue: (initiative) => safeString(initiative.State, 255),
  },
  {
    name: "tags",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: true },
    rallyField: "Tags",
    getValue: (initiative) => {
      if (!initiative.Tags || initiative.Tags.length === 0) {
        return null;
      }
      // initiative.Tags is ["Barter Agreement", "Foo", "…"]
      return initiative.Tags.join(",");
    },
  },
  {
    name: "last_update_date",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: true },
    rallyField: "LastUpdateDate",
    getValue: (initiative) => initiative.LastUpdateDate ?? null,
  },
  {
    name: "_type",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    rallyField: "_type",
    getValue: (initiative) => initiative._type || "",
  },
];
