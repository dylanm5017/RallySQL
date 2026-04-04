import type { MappedInitiative, RallyInitiativeRaw } from "./types";

export function mapRallyInitiative(
  raw: RallyInitiativeRaw
): MappedInitiative {
  const tags =
    raw.Tags && Array.isArray(raw.Tags._tagsNameArray)
      ? raw.Tags._tagsNameArray.map((tag) => tag.Name)
      : [];

  return {
    rallyObjectId: raw.ObjectID,
    name: raw.Name || "",
    formattedId: raw.FormattedID ?? null,
    creationDate: raw.CreationDate ? new Date(raw.CreationDate) : null,
    projectObjectId: raw.Project?.ObjectID ?? null,
    createdByName: raw.CreatedBy?._refObjectName ?? null,
    ownerName: raw.Owner?._refObjectName ?? null,
    fixedBidRate: raw.c_FixedBidRate ?? null,
    hourlyRate: raw.c_HourlyRate ?? null,
    quickbooksCustomerNameId: raw.c_QuickbooksCustomerNameID ?? null,
    quickbooksServices: raw.c_QuickbooksServices ?? null,
    parentObjectId: raw.Parent?.ObjectID ?? null,
    createdAt: null,
    updatedAt: null,
    voluntarySpend: raw.c_VoluntarySpend ?? false,
    stateName: raw.State?._refObjectName ?? null,
    tags,
    lastUpdateDate: raw.LastUpdateDate ? new Date(raw.LastUpdateDate) : null,
    type: "Initiative",
  };
}

export function mapRallyInitiatives(
  rawInitiatives: RallyInitiativeRaw[]
): MappedInitiative[] {
  return rawInitiatives.map(mapRallyInitiative);
}
