import type { MappedFeature, RallyFeatureRaw } from "./types";

export function mapRallyFeature(raw: RallyFeatureRaw): MappedFeature {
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
    quickbooksCustomerNameId: raw.c_QuickbooksCustomerNameID ?? null,
    quickbooksServices: raw.c_QuickbooksServices ?? null,
    sowExpiration: raw.c_SOWExpiration ? new Date(raw.c_SOWExpiration) : null,
    stateName: raw.State?._refObjectName ?? null,
    parentObjectId: raw.Parent?.ObjectID ?? null,
    createdAt: null,
    updatedAt: null,
    lastUpdateDate: raw.LastUpdateDate ? new Date(raw.LastUpdateDate) : null,
    type: "Feature",
    tags,
  };
}

export function mapRallyFeatures(
  rawFeatures: RallyFeatureRaw[]
): MappedFeature[] {
  return rawFeatures.map(mapRallyFeature);
}
