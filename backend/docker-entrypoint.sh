#!/bin/sh
set -eu

upload_root=${FILE_STORAGE_LOCAL_ROOT:-/app/var/uploads}
mkdir -p "$upload_root"
chown -R node:node "$upload_root"

exec gosu node "$@"
