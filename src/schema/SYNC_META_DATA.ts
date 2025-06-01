import sql from "mssql";

import { ColumnDef } from "./COLUMN_TYPE";

export interface SyncMetaData {
  EntityType: string; // e.g., "Company", "Project", etc.
  lastSyncDate: Date;
  updatedAt: Date;
}

export const SYNC_META_DATA_COLUMNS: ColumnDef<SyncMetaData>[] = [
  {
    name: "entity_type",
    type: sql.NVarChar(255),
    sqlType: "NVARCHAR(255)",
    options: { nullable: false },
    getValue: (meta) => meta.EntityType,
  },
  {
    name: "last_sync_date",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: false },
    getValue: (meta) => meta.lastSyncDate,
  },
  {
    name: "created_at",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: false },
    getValue: (_, now) => now,
  },
  {
    name: "updated_at",
    type: sql.DateTime2,
    sqlType: "DATETIME2",
    options: { nullable: false },
    getValue: (_, now) => now,
  },
];
