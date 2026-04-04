import { safeString } from "../../../scripts/utils/stringUtils";
import type { CompanyMysqlRow, MappedCompany } from "../types";

export function adaptCompanyToMysqlRow(
  company: MappedCompany,
  now: Date = new Date()
): CompanyMysqlRow {
  return {
    rally_object_id: company.rallyObjectId,
    name: safeString(company.name, 255)!,
    _type: company.type || "",
    description: safeString(company.description),
    rally_formatted_id: company.formattedId,
    workspace: company.workspaceObjectId,
    created_by: safeString(company.createdByName, 255),
    last_update_date: company.lastUpdateDate,
    owner: safeString(company.ownerName, 255),
    project: company.projectObjectId,
    state: safeString(company.stateName, 255),
    planned_start_date: company.plannedStartDate,
    planned_end_date: company.plannedEndDate,
    c_ClientPreSubContractRate: company.clientPreSubContractRate,
    c_FixedBidRate: company.fixedBidRate,
    c_HourlyRate: company.hourlyRate,
    c_MSA: company.msa,
    c_QuickbooksCustomerNameID: safeString(company.quickbooksCustomerNameId, 255),
    c_QuickbooksServices: safeString(company.quickbooksServices, 255),
    c_SOWExpiration: company.sowExpiration,
    c_SprintlyBillTarget: company.sprintlyBillTarget,
    c_TargetBillHours: company.targetBillHours,
    created_at: company.createdAt ?? now,
    updated_at: company.updatedAt ?? now,
    c_VoluntarySpend: company.voluntarySpend,
  };
}

export function adaptCompaniesToMysqlRows(
  companies: MappedCompany[],
  now: Date = new Date()
): CompanyMysqlRow[] {
  return companies.map((company) => adaptCompanyToMysqlRow(company, now));
}
