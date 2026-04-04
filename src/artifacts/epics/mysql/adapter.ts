import { safeString } from "../../../scripts/utils/stringUtils";
import type { EpicMysqlRow, MappedEpic } from "../types";

export function adaptEpicToMysqlRow(
  epic: MappedEpic,
  now: Date = new Date()
): EpicMysqlRow {
  return {
    rally_object_id: epic.rallyObjectId,
    name: safeString(epic.name, 255)!,
    description: safeString(epic.description),
    rally_formatted_id: safeString(epic.formattedId, 255)!,
    workspace: epic.workspaceObjectId,
    project: epic.projectObjectId,
    created_by: safeString(epic.createdByName, 255),
    owner: safeString(epic.ownerName, 255),
    planned_start_date: epic.plannedStartDate,
    planned_end_date: epic.plannedEndDate,
    c_ClientPreSubContractRate: epic.clientPreSubContractRate,
    c_FixedBidRate: epic.fixedBidRate,
    c_HourlyRate: epic.hourlyRate,
    c_MSA: safeString(epic.msa, 255),
    c_NDA: safeString(epic.nda, 255),
    c_QuickbooksCustomerNameID: safeString(epic.quickbooksCustomerNameId, 255),
    c_QuickbooksServices: safeString(epic.quickbooksServices, 255),
    c_SOWExpiration: epic.sowExpiration,
    c_TargetBillHours: epic.targetBillHours,
    parent: epic.parentObjectId,
    created_at: epic.createdAt ?? now,
    updated_at: epic.updatedAt ?? now,
    last_update_date: epic.lastUpdateDate,
    _type: epic.type || "",
    tags: !epic.tags || epic.tags.length === 0 ? null : epic.tags.join(","),
  };
}

export function adaptEpicsToMysqlRows(
  epics: MappedEpic[],
  now: Date = new Date()
): EpicMysqlRow[] {
  return epics.map((epic) => adaptEpicToMysqlRow(epic, now));
}
