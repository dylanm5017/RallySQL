import type { MappedCompany, RallyCompanyRaw } from "./types";

export function mapRallyCompany(raw: RallyCompanyRaw): MappedCompany {
  return {
    rallyObjectId: raw.ObjectID,
    name: raw.Name || "",
    type: "Company",
    description: raw.Description ?? null,
    formattedId: raw.FormattedID ?? null,
    workspaceObjectId: raw.Workspace?.ObjectID ?? null,
    createdByName: raw.CreatedBy?._refObjectName ?? null,
    lastUpdateDate: raw.LastUpdateDate ? new Date(raw.LastUpdateDate) : null,
    ownerName: raw.Owner?._refObjectName ?? null,
    projectObjectId: raw.Project?.ObjectID ?? null,
    stateName: raw.State?._refObjectName ?? null,
    plannedStartDate: raw.PlannedStartDate
      ? new Date(raw.PlannedStartDate)
      : null,
    plannedEndDate: raw.PlannedEndDate ? new Date(raw.PlannedEndDate) : null,
    clientPreSubContractRate: raw.c_ClientPreSubContractRate ?? null,
    fixedBidRate: raw.c_FixedBidRate ?? null,
    hourlyRate: raw.c_HourlyRate ?? null,
    msa: raw.c_MSA ?? null,
    quickbooksCustomerNameId: raw.c_QuickbooksCustomerNameID ?? null,
    quickbooksServices: raw.c_QuickbooksServices ?? null,
    sowExpiration: raw.c_SOWExpiration ? new Date(raw.c_SOWExpiration) : null,
    sprintlyBillTarget: raw.c_SprintlyBillTarget ?? null,
    targetBillHours: raw.c_TargetBillHours ?? null,
    createdAt: null,
    updatedAt: null,
    voluntarySpend: raw.c_VoluntarySpend ?? false,
  };
}

export function mapRallyCompanies(rawCompanies: RallyCompanyRaw[]): MappedCompany[] {
  return rawCompanies.map(mapRallyCompany);
}
