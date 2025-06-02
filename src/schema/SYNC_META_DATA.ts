import { ColumnDef } from "./COLUMN_TYPE";

export interface SyncMetaData {
  EntityType: string; // e.g., "Company", "Project", etc.
  lastSyncDate: Date;
  updatedAt: Date;
}

export const SYNC_META_DATA_COLUMNS: ColumnDef<SyncMetaData>[] = [
  {
    name: "entity_type",
    type: "VARCHAR(255)", // MySQL string type
    sqlType: "VARCHAR(255)",
    options: { nullable: false },
    getValue: (meta) => meta.EntityType,
  },
  {
    name: "last_sync_date",
    type: "DATETIME", // MySQL date-time type
    sqlType: "DATETIME",
    options: { nullable: false },
    getValue: (meta) => meta.lastSyncDate,
  },
  {
    name: "created_at",
    type: "DATETIME",
    sqlType: "DATETIME",
    options: { nullable: false },
    getValue: (_, now) => now,
  },
  {
    name: "updated_at",
    type: "DATETIME",
    sqlType: "DATETIME",
    options: { nullable: false },
    getValue: (_, now) => now,
  },
];
