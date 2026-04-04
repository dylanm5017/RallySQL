# Docker Usage

## Overview

The project can now run as a Dockerized batch service with:

- a MySQL container
- one RallySQL application image
- two dedicated app services: `app-setup` and `app-sync`

## Files

- [Dockerfile](/home/dyl/work/Tanduo/RallySQL/Dockerfile)
- [docker-compose.yml](/home/dyl/work/Tanduo/RallySQL/docker-compose.yml)
- [.env.docker.example](/home/dyl/work/Tanduo/RallySQL/.env.docker.example)
- [docker/entrypoint.sh](/home/dyl/work/Tanduo/RallySQL/docker/entrypoint.sh)

## NPM Shortcuts

The repo includes `npm` commands that wrap the common Docker workflows:

```bash
npm run docker:build
npm run docker:db
npm run docker:setup
npm run docker:sync
```

Useful extras:

```bash
npm run docker:test
npm run docker:test:setup
npm run docker:reset
npm run docker:db:shell
npm run docker:db:tables
```

The DB helper commands use the MySQL credentials configured for the container, so they still work if you change the defaults in `.env.docker`.

### Shortcut reference

- `npm run docker:build`: build the app image
- `npm run docker:build:clean`: rebuild without Docker cache
- `npm run docker:db`: start the MySQL container in the background
- `npm run docker:setup`: rebuild and run the setup container
- `npm run docker:sync`: rebuild and run the sync container
- `npm run docker:test`: rebuild and run sync
- `npm run docker:test:setup`: rebuild and run setup
- `npm run docker:reset`: delete the Docker DB volume and start a fresh DB
- `npm run docker:db:shell`: open a MySQL shell in the DB container
- `npm run docker:db:tables`: list DB tables
- `npm run docker:logs:setup`: show setup logs
- `npm run docker:logs:sync`: show sync logs
- `npm run docker:logs:db`: show DB logs
- `npm run docker:down`: stop the compose stack

## First-Time Setup

1. Create a local Docker env file:

```bash
cp .env.docker.example .env.docker
```

2. Fill in `RALLY_API_KEY` in `.env.docker`.

3. Build the containers:

```bash
npm run docker:build
```

4. Run the setup service:

```bash
npm run docker:setup
```

`docker:setup` rebuilds the image before starting the setup container, so code changes in `src/` are picked up automatically.

## Run a Sync

```bash
npm run docker:sync
```

`docker:sync` also rebuilds automatically before it runs.

## Inspect the Database

Open a MySQL shell inside the database container:

```bash
npm run docker:db:shell
```

If you changed the DB username, password, or database name in `.env.docker`, use those values instead.

### List tables

Inside the MySQL shell:

```sql
SHOW TABLES;
```

### Describe a table

```sql
DESCRIBE Initiatives;
```

### Preview rows

```sql
SELECT * FROM Initiatives LIMIT 10;
SELECT * FROM SyncMetaData;
SELECT * FROM TimeEntrySummary LIMIT 10;
```

### Exit the MySQL shell

```sql
exit
```

### One-off commands without opening the shell

List tables directly from your terminal:

```bash
npm run docker:db:tables
```

Preview data directly from your terminal:

```bash
docker compose exec db mysql -urally -prally_password rally -e "SELECT * FROM Initiatives LIMIT 10;"
docker compose exec db mysql -urally -prally_password rally -e "SELECT * FROM SyncMetaData;"
```

## Connect From Local Tools

The MySQL container is exposed to your host machine on:

- host: `127.0.0.1`
- port: `3307` by default

You can change that host port in `.env.docker` with:

```bash
DB_EXPOSE_PORT=3307
```

After changing it, restart the DB service:

```bash
npm run docker:down
npm run docker:db
```

### DBeaver / MySQL Workbench settings

Use these connection values:

- Host: `127.0.0.1`
- Port: `3307`
- Database: `rally`
- Username: `rally`
- Password: `rally_password`

If you changed those values in `.env.docker`, use your custom values instead.

### Verify the exposed port from your terminal

```bash
docker compose ps
```

You should see a port mapping similar to:

```text
127.0.0.1:3307->3306/tcp
```

## Rebuild After Code Changes

```bash
npm run docker:build
```

## Test Code Changes

Use this workflow after editing the TypeScript code.

### 1. Rebuild the image

```bash
npm run docker:build
```

If you changed dependencies, want a completely fresh image, or suspect Docker cache issues:

```bash
npm run docker:build:clean
```

### 2. Start or refresh the database

If the DB is not running:

```bash
npm run docker:db
```

If you need a clean database for a full retest:

```bash
npm run docker:reset
```

Warning: `docker compose down -v` deletes the MySQL data volume and removes all imported data.

### 3. Run the relevant app flow

If your change affects initial load behavior, schema creation, or setup-time inserts:

```bash
npm run docker:setup
```

If your change affects incremental sync behavior:

```bash
npm run docker:sync
```

### 4. Check container logs

To view the latest logs from a service:

```bash
npm run docker:logs:setup
npm run docker:logs:sync
npm run docker:logs:db
```

To follow logs live while testing:

```bash
docker compose logs -f app-sync
```

### 5. Verify the database state

Check that the expected tables and rows exist:

```bash
npm run docker:db:tables
docker compose exec db mysql -urally -prally_password rally -e "SELECT * FROM SyncMetaData;"
```

You can also inspect a specific artifact table:

```bash
docker compose exec db mysql -urally -prally_password rally -e "SELECT * FROM Initiatives LIMIT 10;"
```

### 6. Repeat after additional changes

For most code-only changes, the normal loop is:

```bash
npm run docker:test
```

If you changed schema definitions or setup logic, use:

```bash
npm run docker:reset
npm run docker:setup
```

## Troubleshooting

### Setup or sync is running old code

If container output does not match your current files, you are probably running an older image build.

Use:

```bash
npm run docker:setup
```

or:

```bash
npm run docker:sync
```

Both commands rebuild automatically before starting.

If you suspect a stale Docker cache, use:

```bash
npm run docker:build:clean
npm run docker:setup
```

## Notes

- The application now reads `DB_PORT` and `DB_DATABASE` for Docker compatibility.
- The DB client retries initial connection attempts, which helps during container startup.
- The dedicated `app-setup` and `app-sync` services avoid the one-off `docker compose run` networking issue you hit on CachyOS.
- The MySQL container is published to host port `3307` by default so local tools can connect without conflicting with a typical local MySQL instance on `3306`.
- The current application behavior is unchanged beyond container/runtime support; the setup and sync job lists still come from the existing TypeScript scripts.
