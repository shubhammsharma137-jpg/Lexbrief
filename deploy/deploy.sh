#!/bin/sh
# Runs on the server: deploy one version, roll back if it doesn't come up healthy.
#   ./deploy.sh v1.2.0
# Keeps the last good version in .deployed-version.
set -eu
cd "$(dirname "$0")"
version="${1:?usage: deploy.sh <version>}"
compose="docker compose -f docker-compose.prod.yml --env-file .env"
previous="$(cat .deployed-version 2>/dev/null || true)"
domain="$(grep -E '^DOMAIN=' .env | cut -d= -f2-)"

health() {
  # Through Caddy on this host, so TLS and the proxy are checked too.
  for i in $(seq 1 30); do
    curl -fsS --resolve "$domain:443:127.0.0.1" "https://$domain/health" >/dev/null 2>&1 && return 0
    sleep 4
  done
  return 1
}

echo "[deploy] $previous -> $version"
APP_VERSION="$version" $compose pull web worker migrate
# Migrations are additive (expand first, contract in a later release), so the running
# version keeps working while they run, and a rollback needs no down-migration.
APP_VERSION="$version" $compose run --rm migrate
APP_VERSION="$version" $compose up -d --remove-orphans caddy web worker backup

if health; then
  echo "$version" > .deployed-version
  docker image prune -f >/dev/null
  echo "[deploy] $version is live"
else
  echo "[deploy] $version failed its health check" >&2
  $compose logs --tail 80 web >&2 || true
  if [ -n "$previous" ]; then
    echo "[deploy] rolling back to $previous" >&2
    APP_VERSION="$previous" $compose up -d web worker
    health && echo "[deploy] back on $previous" >&2
  fi
  exit 1
fi
