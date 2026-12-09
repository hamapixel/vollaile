#!/bin/sh
set -eu
umask 077
mkdir -p /backups
while true; do
  stamp=$(date -u +%Y%m%dT%H%M%SZ)
  tmp="/backups/aviculture-${stamp}.dump.partial"
  final="/backups/aviculture-${stamp}.dump"
  if pg_dump --format=custom --no-owner --no-acl --file="$tmp" && pg_restore --list "$tmp" >/dev/null; then
    mv "$tmp" "$final"
    echo "Backup created: $final"
    find /backups -type f -name 'aviculture-*.dump' -mtime +14 -delete
    sleep 86400
  else
    rm -f "$tmp"
    echo "Backup failed; retaining previous backups." >&2
    sleep 300
  fi
done
