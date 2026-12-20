# Nightly logical backup of the LexBrief database to an S3-compatible bucket.
FROM alpine:3.21
RUN apk add --no-cache postgresql17-client aws-cli tzdata
COPY backup.sh /usr/local/bin/backup.sh
RUN chmod +x /usr/local/bin/backup.sh
# crond runs in the foreground; the schedule comes from BACKUP_CRON (UTC).
CMD ["/bin/sh", "-c", "echo \"$BACKUP_CRON /usr/local/bin/backup.sh >> /proc/1/fd/1 2>&1\" > /etc/crontabs/root && crond -f -l 8"]
