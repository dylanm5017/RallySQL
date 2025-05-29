import sql from "mssql";
import { safeString } from "../utils/stringUtils";
import { Company } from "../apis/companies";

export const COMPANY_COLUMNS: Array<{
  name: string;
  type: any;
  options?: sql.IColumnOptions;
  getValue: (comp: Company, now: Date) => any;
}> = [
  {
    name: "rally_object_id",
    type: sql.BigInt,
    options: { nullable: false },
    getValue: (comp) => comp.ObjectID,
  },
  {
    name: "name",
    type: sql.NVarChar(255),
    options: { nullable: false },
    getValue: (comp) => safeString(comp.Name, 255)!,
  },
  {
    name: "description",
    type: sql.NVarChar(sql.MAX),
    getValue: (comp) => safeString(comp.Description),
  },
  {
    name: "rally_formatted_id",
    type: sql.NVarChar(255),
    getValue: (comp) => safeString(comp.FormattedID, 255),
  },
  {
    name: "workspace",
    type: sql.BigInt,
    getValue: (comp) => comp.Workspace ?? null,
  },
  {
    name: "created_by",
    type: sql.NVarChar(255),
    getValue: (comp) => safeString(comp.CreatedBy, 255),
  },
  {
    name: "last_update_date",
    type: sql.DateTime2,
    getValue: (comp) => comp.LastUpdateDate ?? null,
  },
  {
    name: "owner",
    type: sql.NVarChar(255),
    getValue: (comp) => safeString(comp.Owner, 255),
  },
  {
    name: "project",
    type: sql.BigInt,
    getValue: (comp) => comp.Project ?? null,
  },
  {
    name: "state",
    type: sql.NVarChar(255),
    getValue: (comp) => safeString(comp.State, 255),
  },
  {
    name: "planned_start_date",
    type: sql.DateTime2,
    getValue: (comp) => comp.PlannedStartDate ?? null,
  },
  {
    name: "planned_end_date",
    type: sql.DateTime2,
    getValue: (comp) => comp.PlannedEndDate ?? null,
  },
  {
    name: "c_ClientPreSubContractRate",
    type: sql.Decimal(18, 2),
    getValue: (comp) => comp.c_ClientPreSubContractRate ?? null,
  },
  {
    name: "c_FixedBidRate",
    type: sql.Decimal(18, 2),
    getValue: (comp) => comp.c_FixedBidRate ?? null,
  },
  {
    name: "c_HourlyRate",
    type: sql.Decimal(18, 2),
    getValue: (comp) => comp.c_HourlyRate ?? null,
  },
  {
    name: "c_MSA",
    type: sql.Bit,
    getValue: (comp) => comp.c_MSA ?? null,
  },
  {
    name: "c_QuickbooksCustomerNameID",
    type: sql.NVarChar(255),
    getValue: (comp) => safeString(comp.c_QuickbooksCustomerNameID, 255),
  },
  {
    name: "c_QuickbooksServices",
    type: sql.NVarChar(255),
    getValue: (comp) => safeString(comp.c_QuickbooksServices, 255),
  },
  {
    name: "c_SOWExpiration",
    type: sql.DateTime2,
    getValue: (comp) => comp.c_SOWExpiration ?? null,
  },
  {
    name: "c_SprintlyBillTarget",
    type: sql.Decimal(18, 2),
    getValue: (comp) => comp.c_SprintlyBillTarget ?? null,
  },
  {
    name: "c_TargetBillHours",
    type: sql.Decimal(18, 2),
    getValue: (comp) => comp.c_TargetBillHours ?? null,
  },
  {
    name: "created_at",
    type: sql.DateTime2,
    options: { nullable: false },
    getValue: (_comp, now) => now,
  },
  {
    name: "updated_at",
    type: sql.DateTime2,
    options: { nullable: false },
    getValue: (_comp, now) => now,
  },
];
