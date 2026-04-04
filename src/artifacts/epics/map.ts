import type { MappedEpic, RallyEpicRaw } from "./types";

export function mapRallyEpic(raw: RallyEpicRaw): MappedEpic {
  const tags =
    raw.Tags && Array.isArray(raw.Tags._tagsNameArray)
      ? raw.Tags._tagsNameArray.map((tag) => tag.Name)
      : [];

  return {
    rallyObjectId: raw.ObjectID,
    name: raw.Name || "",
    description: raw.Description ?? null,
    formattedId: raw.FormattedID ?? null,
    workspaceObjectId: raw.Workspace?.ObjectID ?? null,
    projectObjectId: raw.Project?.ObjectID ?? null,
    createdByName: raw.CreatedBy?._refObjectName ?? null,
    ownerName: raw.Owner?._refObjectName ?? null,
    plannedStartDate: raw.PlannedStartDate ? new Date(raw.PlannedStartDate) : null,
    plannedEndDate: raw.PlannedEndDate ? new Date(raw.PlannedEndDate) : null,
    clientPreSubContractRate: raw.c_ClientPreSubContractRate ?? null,
    fixedBidRate: raw.c_FixedBidRate ?? null,
    hourlyRate: raw.c_HourlyRate ?? null,
    msa: raw.c_MSA ?? null,
    nda: raw.c_NDA ?? null,
    quickbooksCustomerNameId: raw.c_QuickbooksCustomerNameID ?? null,
    quickbooksServices: raw.c_QuickbooksServices ?? null,
    sowExpiration: raw.c_SOWExpiration ? new Date(raw.c_SOWExpiration) : null,
    targetBillHours: raw.c_TargetBillHours ?? null,
    parentObjectId: raw.Parent?.ObjectID ?? null,
    createdAt: null,
    updatedAt: null,
    lastUpdateDate: raw.LastUpdateDate ? new Date(raw.LastUpdateDate) : null,
    type: "Epic",
    tags,
  };
}

export function mapRallyEpics(rawEpics: RallyEpicRaw[]): MappedEpic[] {
  return rawEpics.map(mapRallyEpic);
}
