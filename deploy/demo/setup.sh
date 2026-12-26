#!/bin/sh
# Builds and starts the LexBrief demo. Run it again after `git pull` to update.
#   ./setup.sh                 build, migrate, start
#   ./setup.sh lexbrief.dump   same, loading the cases from a dump made with `npm run db:export`
set -eu
cd "$(dirname "$0")"
[ -f .env ] || cp .env.example .env

# Fill any empty secret with a random value, once.
for k in POSTGRES_PASSWORD PAYLOAD_SECRET BETTER_AUTH_SECRET AI_KEYS_SECRET; do
  if grep -qE "^$k=$" .env; then
    sed -i "s|^$k=$|$k=$(openssl rand -hex 32)|" .env
    echo "[demo] generated $k"
  fi
done
grep -q '^DOMAIN=lexbrief.example.com' .env && { echo "[demo] set DOMAIN and NEXT_PUBLIC_SERVER_URL in deploy/demo/.env first"; exit 1; }

dc="docker compose"
echo "[demo] building (5-10 minutes the first time)"
$dc build web
$dc --profile tools build migrate
$dc up -d --wait postgres

if [ "${1:-}" != "" ]; then
  echo "[demo] loading $1"
  $dc exec -T postgres pg_restore --clean --if-exists --no-owner -U lexbrief -d lexbrief < "$1" || echo "[demo] pg_restore reported warnings (usually harmless)"
  echo "[demo] judgments loaded: $($dc exec -T postgres psql -U lexbrief -d lexbrief -tAc 'SELECT count(*) FROM judgments')"
fi

$dc --profile tools run --rm migrate
$dc up -d web caddy

domain=$(grep -E '^DOMAIN=' .env | cut -d= -f2-)
for i in $(seq 1 30); do
  if curl -fsS "https://$domain/health" >/dev/null 2>&1; then echo "[demo] live at https://$domain"; exit 0; fi
  sleep 4
done
echo "[demo] not answering on https://$domain yet. Check the DNS record and: docker compose logs web caddy"
exit 1
