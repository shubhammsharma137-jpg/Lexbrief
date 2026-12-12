# LexBrief

Supreme Court of India judgments for law students: a two-minute audio brief, a structured brief checked by a legal reviewer, and the full text of the judgment.

Next.js 16 with Payload 3 embedded, on Postgres 17 with pgvector. Read [DESIGN.md](DESIGN.md) before any UI work.

## Run it locally

Needs Node 24+ and Docker.

```sh
cp .env.example .env          # then set PAYLOAD_SECRET
npm install
npm run db:up                 # Postgres + pgvector on localhost:54329
npm run migrate
npm run dev                   # http://localhost:3000, admin at /admin
```

The first visit to `/admin` asks you to create the first staff account (an admin).

## Database changes

Schema changes only go through migrations (`push` is off):

```sh
npm run migrate:create -- short_name   # after changing a collection
npm run migrate
```

Commit the generated `src/migrations/*.ts` and `*.json` files.

## Tests

```sh
npm run test:int    # Vitest against the local database
npm run test:e2e    # Playwright; starts its own dev server on port 3100
```

CI (`.github/workflows/ci.yml`) runs lint, type checks, migrations on an empty database, integration tests, the production build, a smoke test of `/health`, `/admin` and `/api`, then the browser tests.

## Health

`GET /health` returns `{"ok":true,"database":"up","pgvector":true}`, or 503 if the database or pgvector is missing.
