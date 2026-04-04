import type { MappedTimeEntryItem, RallyTimeEntryItemRaw } from "./types";

export function mapRallyTimeEntryItem(
  raw: RallyTimeEntryItemRaw
): MappedTimeEntryItem {
  return {
    rallyObjectId: raw.ObjectID,
    userName: raw.User?._refObjectName ?? null,
    workProductObjectId: raw.WorkProduct?.ObjectID ?? null,
    taskObjectId: raw.Task?.ObjectID ?? null,
    projectObjectId: raw.Project?.ObjectID ?? null,
    weekStartDate: raw.WeekStartDate ? new Date(raw.WeekStartDate) : null,
    createdAt: null,
    updatedAt: null,
    lastUpdateDate: raw.LastUpdateDate ? new Date(raw.LastUpdateDate) : null,
    type: "TimeEntryItem",
  };
}

export function mapRallyTimeEntryItems(
  rawItems: RallyTimeEntryItemRaw[]
): MappedTimeEntryItem[] {
  return rawItems.map(mapRallyTimeEntryItem);
}
