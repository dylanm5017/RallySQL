import type {
  MappedTimeEntryValue,
  TimeEntryValueMysqlRow,
} from "../types";

export function adaptTimeEntryValueToMysqlRow(
  value: MappedTimeEntryValue,
  now: Date = new Date()
): TimeEntryValueMysqlRow {
  return {
    rally_object_id: value.rallyObjectId,
    TimeEntryItem: value.timeEntryItemObjectId,
    DateVal: value.dateVal,
    Hours: value.hours,
    created_at: value.createdAt ?? now,
    updated_at: value.updatedAt ?? now,
    last_update_date: value.lastUpdateDate,
    _type: value.type || "",
  };
}

export function adaptTimeEntryValuesToMysqlRows(
  values: MappedTimeEntryValue[],
  now: Date = new Date()
): TimeEntryValueMysqlRow[] {
  return values.map((value) => adaptTimeEntryValueToMysqlRow(value, now));
}
