import type {
  MappedTimeEntryItem,
  TimeEntryItemMysqlRow,
} from "../types";

export function adaptTimeEntryItemToMysqlRow(
  item: MappedTimeEntryItem,
  now: Date = new Date()
): TimeEntryItemMysqlRow {
  return {
    rally_object_id: item.rallyObjectId,
    User: item.userName,
    WorkProduct: item.workProductObjectId,
    Task: item.taskObjectId,
    Project: item.projectObjectId,
    WeekStartDate: item.weekStartDate,
    created_at: item.createdAt ?? now,
    updated_at: item.updatedAt ?? now,
    last_update_date: item.lastUpdateDate,
    _type: item.type || "",
  };
}

export function adaptTimeEntryItemsToMysqlRows(
  items: MappedTimeEntryItem[],
  now: Date = new Date()
): TimeEntryItemMysqlRow[] {
  return items.map((item) => adaptTimeEntryItemToMysqlRow(item, now));
}
