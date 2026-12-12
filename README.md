# LexBrief

Supreme Court of India judgments for law students: a two-minute audio brief, a structured brief checked by a legal reviewer, and the full text of the judgment.

Next.js 16 with Payload 3 embedded, on Postgres 17 with pgvector. Read [DESIGN.md](DESIGN.md) before any UI work. The look: warm paper, white panels, an oxblood accent for actions, a near-black frame, sans-serif type only (Hind for headings and apparatus, Noto Sans for reading), and green only where a legal reviewer has checked something.

## Run it locally

Needs Node 24+ and Docker.

```sh
npm install
npm run setup:local   # creates .env, starts Postgres + pgvector on localhost:54329, runs migrations
npm run dev           # http://localhost:3000, admin at /admin
```

The first visit to `/admin` asks you to create the first staff account (an admin).

## Content model

| Collection | What it holds |
|---|---|
| `judgments` | One Supreme Court judgment: title, citations, court, date, bench, subjects, statutes, cited cases. `visibility` is **hidden** until a reviewer publishes it. `sensitive` marks cases that need name masking. |
| `opinions` | Each opinion in a judgment (majority, concurring, dissenting), in order. |
| `paragraphs` | Numbered paragraphs. Anchor = opinion index + number (`o2-p14`), because numbering restarts in each opinion. |
| `briefs` | The structured brief (summary, facts, issues, holding, ratio, obiter, audio script). One `status`: Ingested → AI draft → In review → Verified → Flagged. Every save is versioned (audit log). |
| `audio-briefs` | The two-minute audio and its per-sentence timings. |
| `tracks` | Ordered study tracks, e.g. Constitutional Law. |
| `error-reports` | "Report an error" submissions from readers; staff only can read them. |
| `courts`, `judges`, `subjects`, `statutes` | Reference data. |

**Publication rule:** reader pages, search, Ask and the sitemap read only through `src/lib/content`. It queries with access control on, so readers never see a hidden judgment, its paragraphs, audio, or a brief that is not "AI draft" or "Verified". `tests/int/content-access.int.spec.ts` checks this.

## Importing judgments

Judgments come from the [AWS Open Data mirror of Supreme Court judgments](https://registry.opendata.aws/indian-supreme-court-judgments/) (CC BY 4.0). Each one is identified by its data path (the SCR volume and pages), and an optional slug follows a colon:

```sh
npm run import:sc -- 2017_10_569_999:k-s-puttaswamy-v-union-of-india-2017
```

The importer downloads the metadata and PDF (cached in `.cache/sc`), extracts the text, removes running heads, page numbers and margin letters, and splits it into opinions and numbered paragraphs. Numbering restarts in each opinion, and quoted clauses numbered "1." are not mistaken for paragraphs. The judgment lands **hidden**, with an "Ingested" brief. Notes for the reviewer (paragraph-number gaps from OCR, sensitive-case signals) are stored on the judgment in the admin. Re-running replaces the paragraphs.

Puttaswamy, for example, imports as 7 parts (six opinions and the Order of the Court) with 481 paragraphs.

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
# If a dev server is already running (Next allows one per folder), reuse it:
# E2E_PORT=3001 npm run test:e2e
```

CI (`.github/workflows/ci.yml`) runs lint, type checks, migrations on an empty database, integration tests, the production build, a smoke test of `/health`, `/admin` and `/api`, then the browser tests.

## Health

`GET /health` returns `{"ok":true,"database":"up","pgvector":true}`, or 503 if the database or pgvector is missing.
