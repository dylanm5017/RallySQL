# RallySQL Architecture

## Overview

RallySQL is a TypeScript ETL-style service that pulls data from Rally and writes it into a MySQL database under the `rally` schema.

The service has two runtime modes:

- `setup`: creates tables and performs the initial artifact loads
- `sync`: performs recurring upsert-based synchronization, handles deletions, and updates sync metadata

The current artifact flow is:

`FETCH -> MAP -> ADAPT -> WRITE -> TRACK`

Meaning:

1. Fetch Rally data for one artifact.
2. Map Rally payloads into an artifact-local canonical shape.
3. Adapt that canonical shape into the MySQL row shape used by the current schema.
4. Write rows into MySQL using shared table/create and chunked upsert utilities.
5. Track sync state in `rally.SyncMetaData`.

## Main Components

### 1. Configuration

File: [src/config/index.ts](/home/dyl/work/Tanduo/RallySQL/src/config/index.ts)

Configuration is loaded from environment variables via `dotenv`.

Important values:

- `RALLY_API_KEY`: Rally authentication
- `RALLY_PROJECT_NAME`: optional project name, defaulting to `Kelp Desk`
- `DB_*`: database connection settings

### 2. External Clients

#### Rally client

File: [src/clients/rallyClient.ts](/home/dyl/work/Tanduo/RallySQL/src/clients/rallyClient.ts)

All Rally reads go through the shared Rally client wrapper around the `rally` npm package.

#### Database client

File: [src/clients/dbClient.ts](/home/dyl/work/Tanduo/RallySQL/src/clients/dbClient.ts)

The database layer creates a shared MySQL connection using `mysql2/promise`. Other modules await `dbPool` or call `getDbConnection()`.

Notes:

- The code talks to MySQL, even though some naming still looks SQL Server-oriented.
- The implementation creates a single connection, not a pooled connection object.

### 3. Entry Points and Runtime Modes

#### Setup mode

File: [src/scripts/setup.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/setup.ts)

`npm run setup`:

- runs an ordered list of artifact setup jobs
- ensures data tables exist as each artifact is written
- creates or updates `rally.SyncMetaData`

#### Sync mode

File: [src/scripts/sync.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/sync.ts)

`npm run sync`:

- runs an ordered list of artifact sync jobs
- fetches changed or current Rally data depending on the artifact
- upserts rows into MySQL
- optionally deletes rows for Rally-deleted records
- updates each artifact's `lastSyncDate`

#### Sync artifact constants

File: [src/scripts/main.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/main.ts)

`main.ts` now serves as the shared home for `SYNC_ARTIFACTS` and `SYNC_ARTIFACTS_ARRAY`, which are reused for sync metadata and runner configuration.

## Artifact Layout

Refactored artifacts now live under `src/artifacts/<artifact>/`.

Each artifact follows the same structure:

```text
src/artifacts/<artifact>/
  fetch.ts
  map.ts
  types.ts
  mysql/
    adapter.ts
    writer.ts
  pipeline/
    setup.ts
    sync.ts
  index.ts
```

Responsibilities:

- `fetch.ts`: Rally query configuration, paging, retry usage
- `map.ts`: Rally payload -> canonical artifact shape
- `types.ts`: raw Rally types, canonical mapped type, MySQL row type
- `mysql/adapter.ts`: canonical artifact -> MySQL row
- `mysql/writer.ts`: table ensure, chunked upsert, delete-by-`rally_object_id`
- `pipeline/setup.ts`: artifact setup flow
- `pipeline/sync.ts`: artifact sync flow
- `index.ts`: artifact-local re-exports

Examples:

- [src/artifacts/stories/fetch.ts](/home/dyl/work/Tanduo/RallySQL/src/artifacts/stories/fetch.ts)
- [src/artifacts/tasks/map.ts](/home/dyl/work/Tanduo/RallySQL/src/artifacts/tasks/map.ts)
- [src/artifacts/features/mysql/writer.ts](/home/dyl/work/Tanduo/RallySQL/src/artifacts/features/mysql/writer.ts)

## Compatibility Layers

### Schema metadata

Files in `src/schema/` remain in place and still define the current table schemas.

Examples:

- [src/schema/STORY_COLUMNS.ts](/home/dyl/work/Tanduo/RallySQL/src/schema/STORY_COLUMNS.ts)
- [src/schema/TASK_COLUMNS.ts](/home/dyl/work/Tanduo/RallySQL/src/schema/TASK_COLUMNS.ts)

`ColumnDef<T>` still exists and is still used by table creation utilities and some older compatibility paths, but refactored artifact pipelines no longer depend on `getValue()` for their fetch/map/write flow.

### Thin insert/sync wrappers

Files in `src/scripts/inserts/` and `src/scripts/syncs/` remain as compatibility entrypoints.

They now act as thin wrappers around the artifact-local pipeline modules, preserving:

- existing import paths
- direct-execution behavior
- top-level setup and sync orchestration

Examples:

- [src/scripts/inserts/insertStories.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/inserts/insertStories.ts)
- [src/scripts/syncs/syncTasks.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/syncs/syncTasks.ts)

## Shared Runtime Utilities

### Shared runners

Files:

- [src/scripts/runners/insertScriptRunner.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/runners/insertScriptRunner.ts)
- [src/scripts/runners/upsertScriptRunner.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/runners/upsertScriptRunner.ts)

These runners standardize logging, error handling, and orchestration across setup and sync flows.

`runPipeline()` handles the setup-style fetch -> insert flow.

`runUpsertPipeline()` handles the sync-style fetch -> upsert -> delete flow and updates sync metadata in a `finally` block.

### Table creation

File: [src/scripts/create/createTableIfNotExists.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/create/createTableIfNotExists.ts)

`ensureTableExists()`:

- creates the `rally` schema if missing
- creates the main table if missing
- creates a matching staging table named `<Table>_Staging` for most artifacts

The generated table SQL also:

- adds an auto-increment `id` primary key if one is not defined
- adds a unique key on `rally_object_id` when that column exists

That unique key is what enables `ON DUPLICATE KEY UPDATE` upserts.

### Chunked upserts

File: [src/scripts/utils/dbUtils.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/utils/dbUtils.ts)

`bulkUpsertInChunks()` is the shared database write primitive. It:

- slices rows into chunks
- builds multi-row `INSERT ... ON DUPLICATE KEY UPDATE` statements
- writes each chunk sequentially

This is reused across both setup and sync flows, so setup behaves like an idempotent seed rather than a strict insert-only import.

### Sync metadata

Files:

- [src/scripts/create/createSyncMetaTable.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/create/createSyncMetaTable.ts)
- [src/scripts/gets/getLastSyncDate.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/gets/getLastSyncDate.ts)
- [src/scripts/update/updateLastSyncDate.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/update/updateLastSyncDate.ts)

`rally.SyncMetaData` stores one row per artifact type and tracks `lastSyncDate`.

### Deleted item detection

File: [src/apis/deletedItems.ts](/home/dyl/work/Tanduo/RallySQL/src/apis/deletedItems.ts)

Deleted Rally records are discovered by querying `recyclebinentry` objects after the stored last sync date. Sync jobs then remove matching rows by `rally_object_id`.

### Retry wrapper

File: [src/apis/fetchUtils.ts](/home/dyl/work/Tanduo/RallySQL/src/apis/fetchUtils.ts)

`fetchWithRetry()` wraps Rally reads with simple retry behavior and is reused by the refactored artifact fetch modules.

## Time Entry Summary View

File: [src/scripts/create/createTimeEntrySummaryView.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/create/createTimeEntrySummaryView.ts)

The repo includes a helper to create `rally.TimeEntrySummary`, a SQL view over:

- `TimeEntryItems`
- `TimeEntryValues`

This is currently recreated during `TimeEntryValues` sync after the upsert/delete pipeline completes.

## End-to-End Flow

### Setup flow

1. `npm run setup`
2. Ordered insert jobs run from [src/scripts/setup.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/setup.ts)
3. Each artifact setup wrapper delegates to its artifact-local setup pipeline
4. The artifact setup pipeline fetches Rally data, maps it, adapts it, and writes it to MySQL
5. `SyncMetaData` is created or updated

### Sync flow

1. `npm run sync`
2. Ordered sync jobs run from [src/scripts/sync.ts](/home/dyl/work/Tanduo/RallySQL/src/scripts/sync.ts)
3. Each artifact sync wrapper delegates to its artifact-local sync pipeline
4. The artifact sync pipeline fetches current or changed Rally data
5. Rows are adapted and upserted into MySQL
6. Deleted Rally records are removed where applicable
7. `lastSyncDate` is updated for the artifact

## Current Architectural Direction

The repo is intentionally in an incremental transition state:

- artifact-local pipelines under `src/artifacts/` are now the clearest place to follow one artifact end-to-end
- `src/schema/*` remains as compatibility schema metadata
- old `src/apis/*` modules remain in place for compatibility and reference
- shared runners and DB utilities remain unchanged

This keeps the refactor incremental and behavior-preserving while making it much easier to trace and extend one artifact at a time.
