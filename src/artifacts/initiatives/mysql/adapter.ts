import { safeString } from "../../../scripts/utils/stringUtils";
import type { InitiativeMysqlRow, MappedInitiative } from "../types";

export function adaptInitiativeToMysqlRow(
  initiative: MappedInitiative,
  now: Date = new Date()
): InitiativeMysqlRow {
  return {
    rally_object_id: initiative.rallyObjectId,
    name: safeString(initiative.name, 255)!,
    rally_formatted_id: safeString(initiative.formattedId, 255)!,
    creation_date: initiative.creationDate,
    project: initiative.projectObjectId,
    created_by: safeString(initiative.createdByName, 255),
    owner: safeString(initiative.ownerName, 255),
    c_FixedBidRate: initiative.fixedBidRate,
    c_HourlyRate: initiative.hourlyRate,
    c_QuickbooksCustomerNameID: safeString(
      initiative.quickbooksCustomerNameId,
      255
    ),
    c_QuickbooksServices: safeString(initiative.quickbooksServices, 255),
    parent: initiative.parentObjectId,
    created_at: initiative.createdAt ?? now,
    updated_at: initiative.updatedAt ?? now,
    c_VoluntarySpend: initiative.voluntarySpend,
    state: safeString(initiative.stateName, 255),
    tags:
      !initiative.tags || initiative.tags.length === 0
        ? null
        : initiative.tags.join(","),
    last_update_date: initiative.lastUpdateDate,
    _type: initiative.type || "",
  };
}

export function adaptInitiativesToMysqlRows(
  initiatives: MappedInitiative[],
  now: Date = new Date()
): InitiativeMysqlRow[] {
  return initiatives.map((initiative) =>
    adaptInitiativeToMysqlRow(initiative, now)
  );
}
