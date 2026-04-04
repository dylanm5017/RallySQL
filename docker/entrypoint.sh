#!/bin/sh
set -eu

MODE="${1:-${APP_MODE:-sync}}"

echo "Starting RallySQL container in mode: ${MODE}"

case "$MODE" in
  setup)
    exec npm run start:setup
    ;;
  sync)
    exec npm run start:sync
    ;;
  *)
    echo "Unsupported mode: ${MODE}"
    echo "Expected one of: setup, sync"
    exit 1
    ;;
esac
