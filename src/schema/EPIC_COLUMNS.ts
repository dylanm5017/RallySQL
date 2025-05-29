import sql from "mssql";
import { Epic } from "../apis/epics";
import { safeString } from "../utils/stringUtils";

export const EPIC_COLUMNS: Array<{
  name: string;
  type: any;
  options?: sql.IColumnOptions;
  getValue: (epic: Epic, now: Date) => any;
}> = [
  {
    name: "rally_object_id",
    type: sql.BigInt,
    options: { nullable: false },
    getValue: (epic) => epic.ObjectID,
  },
  {
    name: "name",
    type: sql.NVarChar(255),
    options: { nullable: false },
    getValue: (epic) => safeString(epic.Name, 255)!,
  },
  {
    name: "description",
    type: sql.NVarChar(sql.MAX),
    getValue: (epic) => safeString(epic.Description),
  },
  {
    name: "rally_formatted_id",
    type: sql.NVarChar(255),
    options: { nullable: false },
    getValue: (epic) => safeString(epic.FormattedID, 255)!,
  },
  {
    name: "workspace",
    type: sql.BigInt,
    options: { nullable: true },
    getValue: (epic) => epic.Workspace ?? null,
  },
  {
    name: "project",
    type: sql.BigInt,
    options: { nullable: true },
    getValue: (epic) => epic.Project ?? null,
  },
  {
    name: "created_by",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (epic) => safeString(epic.CreatedBy, 255),
  },
  {
    name: "owner",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (epic) => safeString(epic.Owner, 255),
  },
  {
    name: "planned_start_date",
    type: sql.DateTime2,
    options: { nullable: true },
    getValue: (epic) => epic.PlannedStartDate ?? null,
  },
  {
    name: "planned_end_date",
    type: sql.DateTime2,
    options: { nullable: true },
    getValue: (epic) => epic.PlannedEndDate ?? null,
  },
  {
    name: "c_ClientPreSubContractRate",
    type: sql.Decimal(19, 4),
    options: { nullable: true },
    getValue: (epic) => epic.c_ClientPreSubContractRate ?? null,
  },
  {
    name: "c_FixedBidRate",
    type: sql.Decimal(19, 4),
    options: { nullable: true },
    getValue: (epic) => epic.c_FixedBidRate ?? null,
  },
  {
    name: "c_HourlyRate",
    type: sql.Decimal(19, 4),
    options: { nullable: true },
    getValue: (epic) => epic.c_HourlyRate ?? null,
  },
  {
    name: "c_MSA",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (epic) => safeString(epic.c_MSA, 255),
  },
  {
    name: "c_NDA",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (epic) => safeString(epic.c_NDA, 255),
  },
  {
    name: "c_QuickbooksCustomerNameID",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (epic) => safeString(epic.c_QuickbooksCustomerNameID, 255),
  },
  {
    name: "c_QuickbooksServices",
    type: sql.NVarChar(255),
    options: { nullable: true },
    getValue: (epic) => safeString(epic.c_QuickbooksServices, 255),
  },
  {
    name: "c_SOWExpiration",
    type: sql.DateTime2,
    options: { nullable: true },
    getValue: (epic) => epic.c_SOWExpiration ?? null,
  },
  {
    name: "c_TargetBillHours",
    type: sql.Decimal(19, 4),
    options: { nullable: true },
    getValue: (epic) => epic.c_TargetBillHours ?? null,
  },
  {
    name: "parent",
    type: sql.BigInt,
    options: { nullable: true },
    getValue: (epic) => epic.Parent ?? null,
  },
  {
    name: "created_at",
    type: sql.DateTime2,
    options: { nullable: false },
    getValue: (_epic, now) => now,
  },
  {
    name: "updated_at",
    type: sql.DateTime2,
    options: { nullable: false },
    getValue: (_epic, now) => now,
  },
];
