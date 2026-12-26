#!/bin/sh
# pg_dump (custom format, compressed) → BACKUP_S3_BUCKET/lexbrief/YYYY/MM/lexbrief-<time>.dump
# Needs DATABASE_URL, BACKUP_S3_BUCKET, BACKUP_S3_ENDPOINT, BACKUP_S3_ACCESS_KEY_ID, BACKUP_S3_SECRET_ACCESS_KEY.
# Restore: pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" lexbrief-<time>.dump
set -eu
: "${DATABASE_URL:?}" "${BACKUP_S3_BUCKET:?}" "${BACKUP_S3_ACCESS_KEY_ID:?}" "${BACKUP_S3_SECRET_ACCESS_KEY:?}"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
file="/tmp/lexbrief-$stamp.dump"
echo "[backup] dumping at $stamp"
pg_dump --format=custom --compress=9 --no-owner --file="$file" "$DATABASE_URL"
size=$(du -h "$file" | cut -f1)
AWS_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY" AWS_DEFAULT_REGION="${BACKUP_S3_REGION:-auto}" \
  aws s3 cp "$file" "s3://$BACKUP_S3_BUCKET/lexbrief/$(date -u +%Y/%m)/lexbrief-$stamp.dump" ${BACKUP_S3_ENDPOINT:+--endpoint-url "$BACKUP_S3_ENDPOINT"} --only-show-errors
rm -f "$file"
echo "[backup] uploaded lexbrief-$stamp.dump ($size)"
