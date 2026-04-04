# RallySQL Architecture

## Overview

RallySQL is a TypeScript ETL-style service that pulls data from the Rally API and stores it in a MySQL database under the `rally` schema.

The codebase is organized around two main operational modes:

- `setup`: creates tables and performs an initial seed load
- `sync`: performs recurring upsert-based synchronization and handles deletions

At a high level, the system works like this:

1. Load environment variables and initialize shared clients.
2. Fetch Rally entities through artifact-specific API modules.
3. Map Rally fields into SQL rows using schema definitions.
4. Ensure destination tables exist.
5. Insert or upsert records into MySQL in chunks.
6. Track per-artifact sync state in `rally.SyncMetaData`.

## Main Components

### 1. Configuration

File: [src/config/index.ts](/home/dyl/work/Tanduo/RallySQL/src/config/index.ts)

Configuration is loaded from environment variables via `dotenv`.

Important values:

- `RALLY_API_KEY`: used to authenticate to Rally
- `RALLY_PROJECT_NAME`: optional project name, defaulting to `Kelp Desk`
- `DB_*`: database connection settings

## 2. External Clients

### Rally client

File: [src/clients/rallyClient.ts](/home/dyl/work/Tanduo/RallySQL/src/clients/rallyClient.ts)

The Rally client wraps the `rally` npm package and applies integration headers. All Rally reads flow through this shared client.

### Database client

File: [src/clients/dbClient.ts](/home/dyl/work/Tanduo/RallySQL/src/clients/dbClient.ts)

The database layer creates a single MySQL connection using `mysql2/promise`. Other modules await `dbPool` or call `getDbConnection()` to reuse that connection.

Notes:

- The code talks to MySQL, even though some config naming still looks SQL Server-oriented.
- The implementation creates a connection, not a true pooled connection object.

## 3. Entry Points and Runtime Modes

### Setup mode

File: [src/scripts/setup.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/setup.ts)

`npm run setup` runs the initial load path:

- executes an ordered list of insert jobs
- ensures `SyncMetaData` exists
- seeds `SyncMetaData` rows for all tracked artifact types

This mode is intended for first-time database preparation.

### Sync mode

File: [src/scripts/sync.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/sync.ts)

`npm run sync` runs the ongoing synchronization path:

- executes an ordered list of sync jobs
- each job fetches changed or current Rally data
- upserts records into MySQL
- optionally deletes records removed in Rally
- updates the artifact's last sync timestamp

### Main script

File: [src/scripts/main.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/main.ts)

`main.ts` defines the canonical artifact names in `SYNC_ARTIFACTS` and `SYNC_ARTIFACTS_ARRAY`, which are reused throughout the system for validation and sync metadata. The actual setup and sync calls are currently commented out, so the operational entrypoints are `setup.ts` and `sync.ts`.

## 4. Artifact-Oriented Module Pattern

Each Rally entity is usually implemented across three layers:

1. API fetch module in `src/apis/`
2. schema mapping in `src/schema/`
3. pipeline script in `src/scripts/inserts/` and/or `src/scripts/syncs/`

Example for Projects:

- API fetch: [src/apis/projects.ts](/home/dyl/work/Tanduo/RallySQL/src/apis/projects.ts)
- schema: [src/schema/PROJECT_COLUMNS.ts](/home/dyl/work/Tanduo/RallySQL/src/schema/PROJECT_COLUMNS.ts)
- initial load: [src/scripts/inserts/insertProjects.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/inserts/insertProjects.ts)
- sync: [src/scripts/syncs/syncProjects.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/syncs/syncProjects.ts)

This repeated structure is the core architectural pattern of the repo.

## 5. Schema-Driven Mapping

### Column definitions

File: [src/schema/COLUMN_TYPE.ts](/home/dyl/work/Tanduo/RallySQL/src/schema/COLUMN_TYPE.ts)

Every table is defined as an array of `ColumnDef<T>` objects. A column definition contains:

- the SQL column name
- the SQL type
- an optional Rally field name
- a `getValue()` function that converts an API object into a DB value

Example:

- [src/schema/PROJECT_COLUMNS.ts](/home/dyl/work/Tanduo/RallySQL/src/schema/PROJECT_COLUMNS.ts)

This gives the system one place to define:

- which Rally fields to fetch
- how to shape data into SQL rows
- what schema to create in MySQL

## 6. Table and Schema Management

### Table creation

File: [src/scripts/create/createTableIfNotExists.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/create/createTableIfNotExists.ts)

`ensureTableExists()` is responsible for database bootstrapping:

- creates the `rally` schema if missing
- creates the main table if missing
- creates a matching staging table named `<Table>_Staging` for most artifacts

The generated table SQL also:

- adds an auto-increment `id` primary key if one is not defined
- adds a unique key on `rally_object_id` when that column exists

The unique `rally_object_id` constraint is what makes `ON DUPLICATE KEY UPDATE` upserts work.

### Sync metadata

File: [src/scripts/create/createSyncMetaTable.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/create/createSyncMetaTable.ts)

`rally.SyncMetaData` stores one row per artifact type. It is used to track each artifact's `lastSyncDate`.

Supporting modules:

- read last sync: [src/scripts/gets/getLastSyncDate.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/gets/getLastSyncDate.ts)
- update last sync: [src/scripts/update/updateLastSyncDate.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/update/updateLastSyncDate.ts)

## 7. Shared Pipeline Runners

### Initial load runner

File: [src/scripts/runners/insertScriptRunner.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/runners/insertScriptRunner.ts)

`runPipeline()` standardizes setup-time jobs:

- fetch items from Rally
- insert them into MySQL
- log progress and heartbeat messages
- terminate on unrecoverable errors

### Sync runner

File: [src/scripts/runners/upsertScriptRunner.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/runners/upsertScriptRunner.ts)

`runUpsertPipeline()` standardizes sync jobs:

- fetch latest or changed items
- upsert them into MySQL
- optionally process deletions
- always attempt to update the artifact's last sync date in a `finally` block

This runner is the main orchestrator for ongoing synchronization behavior.

## 8. Data Fetching Strategy

### Rally entity fetches

Files in `src/apis/` contain artifact-specific Rally queries. These modules typically:

- derive the list of Rally fields from the matching schema file
- call `rallyClient.query(...)`
- transform nested Rally objects into flatter DB-ready values

Examples:

- [src/apis/projects.ts](/home/dyl/work/Tanduo/RallySQL/src/apis/projects.ts)
- [src/apis/timeEntryItems.ts](/home/dyl/work/Tanduo/RallySQL/src/apis/timeEntryItems.ts)

### Retry wrapper

File: [src/apis/fetchUtils.ts](/home/dyl/work/Tanduo/RallySQL/src/apis/fetchUtils.ts)

`fetchWithRetry()` wraps Rally reads with simple retry behavior.

### Deleted item detection

File: [src/apis/deletedItems.ts](/home/dyl/work/Tanduo/RallySQL/src/apis/deletedItems.ts)

Deleted records are discovered by querying Rally `recyclebinentry` objects after the stored last sync date. Sync jobs then remove corresponding rows from the local MySQL tables by `rally_object_id`.

## 9. Database Write Strategy

### Chunked bulk upserts

File: [src/scripts/utils/dbUtils.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/utils/dbUtils.ts)

`bulkUpsertInChunks()` is the main database write primitive. It:

- slices items into chunks
- builds multi-row `INSERT ... ON DUPLICATE KEY UPDATE` statements
- writes each chunk sequentially

This is used by both setup and sync paths, which means setup behaves more like an idempotent seed than a strict insert-only import.

## 10. Logging and Observability

### Logger

File: [src/scripts/logger.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/logger.ts)

The service uses Winston for:

- console logging
- `debug.log`
- `error.log`

### Error wrapper

File: [src/scripts/utils/loggingUtils.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/utils/loggingUtils.ts)

`withErrorLogging()` centralizes error capture around fetch, insert, upsert, and delete operations.

## 11. Special Case: Time Entry Reporting View

File: [src/scripts/create/createTimeEntrySummaryView.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/create/createTimeEntrySummaryView.ts)

The repo also includes a helper to create a `rally.TimeEntrySummary` SQL view that joins:

- `TimeEntryItems`
- `TimeEntryValues`

This appears to support reporting over time-entry data, but it is not currently wired into `setup.ts` or `sync.ts`.

## 12. End-to-End Flow

### Setup flow

1. `npm run setup`
2. Ordered insert jobs run from `src/scripts/setup.ts`
3. Each job fetches data from Rally
4. Tables are created if missing
5. Data is written to MySQL
6. `SyncMetaData` is created and seeded

### Sync flow

1. `npm run sync`
2. Ordered sync jobs run from `src/scripts/sync.ts`
3. A job fetches current or changed Rally records
4. Records are upserted into MySQL
5. Deleted Rally items are removed locally when supported
6. `lastSyncDate` is updated for that artifact

## 13. Current Architectural Characteristics

### Strengths

- Consistent per-artifact module layout
- Shared runner abstractions reduce duplication
- Schema definitions drive both fetching and persistence
- Sync metadata supports incremental processing
- Chunked upserts are simple and scalable for moderate data volumes

### Important implementation realities

- The setup and sync job lists are manually curated and order-dependent.
- Some setup jobs are currently commented out, so full initialization depends on which jobs are enabled.
- Most artifact pipelines follow the same pattern, which makes new artifact support straightforward to add.
- Staging tables are created automatically, but the current write paths generally write directly to the main tables.
- The service is best understood as a scheduled ETL sync process, not a long-running API server.

## 14. Directory Map

```text
src/
  apis/         Rally fetch logic per artifact
  clients/      Shared Rally and MySQL clients
  config/       Environment-driven configuration
  schema/       Column definitions and table mapping metadata
  scripts/
    create/     Table/view/bootstrap helpers
    gets/       Sync metadata reads
    inserts/    Initial-load pipelines
    runners/    Shared pipeline orchestration
    syncs/      Incremental sync pipelines
    update/     Sync metadata writes
    utils/      Logging and DB helpers
    logger.ts   Winston logger
    main.ts     Shared artifact constants and optional top-level launcher
    setup.ts    Setup entrypoint
    sync.ts     Sync entrypoint
```

## Summary

RallySQL is a schema-driven synchronization service that mirrors Rally artifacts into MySQL. Its architecture is centered on repeatable artifact pipelines: fetch from Rally, map via column definitions, ensure DB structures exist, write with chunked upserts, and track synchronization state in `SyncMetaData`.
