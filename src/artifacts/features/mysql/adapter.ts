import { safeString } from "../../../scripts/utils/stringUtils";
import type { FeatureMysqlRow, MappedFeature } from "../types";

export function adaptFeatureToMysqlRow(
  feature: MappedFeature,
  now: Date = new Date()
): FeatureMysqlRow {
  return {
    rally_object_id: feature.rallyObjectId,
    name: safeString(feature.name, 255)!,
    description: safeString(feature.description),
    rally_formatted_id: safeString(feature.formattedId, 255)!,
    workspace: feature.workspaceObjectId,
    project: feature.projectObjectId,
    created_by: safeString(feature.createdByName, 255),
    owner: safeString(feature.ownerName, 255),
    planned_start_date: feature.plannedStartDate,
    planned_end_date: feature.plannedEndDate,
    quickbooks_customer_name_id: safeString(
      feature.quickbooksCustomerNameId,
      255
    ),
    quickbooks_services: safeString(feature.quickbooksServices, 255),
    sow_expiration: feature.sowExpiration,
    state: safeString(feature.stateName, 255),
    created_at: feature.createdAt ?? now,
    updated_at: feature.updatedAt ?? now,
    parent: feature.parentObjectId,
    last_update_date: feature.lastUpdateDate,
    _type: feature.type || "",
    tags:
      !feature.tags || feature.tags.length === 0
        ? null
        : feature.tags.join(","),
  };
}

export function adaptFeaturesToMysqlRows(
  features: MappedFeature[],
  now: Date = new Date()
): FeatureMysqlRow[] {
  return features.map((feature) => adaptFeatureToMysqlRow(feature, now));
}
