import type { MappedTimeEntryValue, RallyTimeEntryValueRaw } from "./types";

export function mapRallyTimeEntryValue(
  raw: RallyTimeEntryValueRaw
): MappedTimeEntryValue {
  return {
    rallyObjectId: raw.ObjectID,
    timeEntryItemObjectId: raw.TimeEntryItem?.ObjectID ?? null,
    dateVal: raw.DateVal ? new Date(raw.DateVal) : null,
    hours: raw.Hours ?? null,
    createdAt: null,
    updatedAt: null,
    lastUpdateDate: raw.LastUpdateDate ? new Date(raw.LastUpdateDate) : null,
    type: "TimeEntryValue",
  };
}

export function mapRallyTimeEntryValues(
  rawValues: RallyTimeEntryValueRaw[]
): MappedTimeEntryValue[] {
  return rawValues.map(mapRallyTimeEntryValue);
}
