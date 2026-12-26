# LexBrief

Supreme Court of India judgments for law students: a two-minute audio brief, a structured brief checked by a legal reviewer, and a link to the court's own PDF of the judgment.

Next.js 16 with Payload 3 embedded, on Postgres 17 with pgvector. Read [DESIGN.md](DESIGN.md) before any UI work. The look: warm paper, white panels, an oxblood accent for actions, a near-black frame, sans-serif type only (Hind for headings and apparatus, Noto Sans for reading), and green only where a legal reviewer has checked something.

**Plans and specs:** [docs/architecture.md](docs/architecture.md) (the platform as built, and the target platform by stage with each cloud service and AI model) and [docs/functional-spec.md](docs/functional-spec.md) (features now and later, side by side, with the decisions still open).

The repository lives at `github.com/shubhammsharma137-jpg/Lexbrief`; the default branch is `Shu/main` (branch names must start with `Shu`).

## Run it locally

Needs Node 24+ and Docker.

```sh
npm install
npm run setup:local   # creates .env, starts Postgres + pgvector on localhost:54329, runs migrations
npm run dev           # http://localhost:3000, admin at /admin
```

To fill a local database with the Constitutional Law track (six real judgments, about 50 MB of PDFs on first run):

```sh
npm run import:sc -- 1950_1_88_334:a-k-gopalan-v-state-of-madras-1950 1967_2_762_948:i-c-golak-nath-v-state-of-punjab-1967 1978_2_621_776:maneka-gandhi-v-union-of-india-1978 1981_1_206_342:minerva-mills-v-union-of-india-1980 1994_2_644_1000:s-r-bommai-v-union-of-india-1994 2017_10_569_999:k-s-puttaswamy-v-union-of-india-2017
npm run seed:dev
```

`seed:dev` (refuses to run in production) does what a reviewer would do in the admin: short titles, SCC/AIR citations, the presiding Chief Justice, the track, and an **AI draft** brief for Puttaswamy with its key paragraphs. Golak Nath stays hidden because its opinions still need splitting by a reviewer.

## Search

Search is Postgres full-text search on a stored `tsvector` (paragraph text and titles, GIN-indexed, migration `20261212_170000_search_index`). It is raw SQL, so `src/lib/content/search.ts` filters `visibility = 'published'` itself; `tests/int/search.int.spec.ts` checks that hidden cases never appear. Semantic ranking with embeddings comes later, once an embedding model is chosen.

## Reader accounts

Students sign in through [Better Auth](https://www.better-auth.com) (`src/lib/auth`), mounted at `/api/reader-auth`. Its tables (`reader`, `reader_session`, `reader_account`, `reader_verification`) live in the same Postgres. Staff keep signing in to Payload at `/admin`. The two never mix: a reader cookie is not a Payload session, so it cannot open the admin or write through Payload's API (`tests/e2e/reader.e2e.spec.ts` checks both).

- Email and password work out of the box. Google sign-in turns on when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set; a forged OAuth `state` is rejected (`tests/int/reader-auth.int.spec.ts`).
- Verification and password-reset emails go through Resend when `RESEND_API_KEY` is set; without it they go to the server log only. "Forgot your password?" on the sign-in form leads to `/forgot-password`; the emailed link opens `/reset-password`, works once for an hour, and signs the reader out everywhere else.
- **Account → Your data**: "Download my data" (`GET /api/account/export`) gives the reader a JSON file of their account, saved cases, notes, consent and usage events, never password hashes or tokens. "Delete my account" asks for the password and the word DELETE, then removes the reader; every reader table cascades from `reader`, so nothing of theirs is left (`tests/int/production.int.spec.ts`, `tests/e2e/account.e2e.spec.ts`).
- Better Auth limits sign-in (5 a minute), sign-up, reset and delete requests per address in production.
- Set `BETTER_AUTH_SECRET` in production; locally it falls back to `PAYLOAD_SECRET`.

The library (saved cases and notes against paragraphs) is in `src/lib/library`. Every query takes the reader id in its `WHERE` clause, and only published cases can be saved or noted (`tests/int/library.int.spec.ts`).

## Consent and usage events

Signed-in readers are asked once, in a band under the header (not a modal), whether LexBrief may record usage events: visit start, brief opened, paragraph jumped to, audio progress, end of brief reached. Without a yes nothing is written: `recordEvent` in `src/lib/events` inserts through a `SELECT` on the reader's consent row. Readers can turn events off in `/library`, which also deletes what was recorded. Events go to LexBrief's own Postgres and nowhere else. The notice is at `/privacy`; bump `NOTICE_VERSION` to ask again after a material change.

## Daily fetch

Every morning at 07:00 IST (01:30 UTC) a Payload job lists the AWS mirror for judgments added in the last 14 days, imports up to 20 that LexBrief does not have, and logs the run in **Review → Fetch runs**. Everything it imports is **hidden** with an "Ingested" brief. Nothing is published, and nothing is AI-drafted: drafting only happens when a reviewer asks for it (eng review D10).

- The job queue runs only on the worker (`APP_ROLE=worker`, see Production) or where `ENABLE_DAILY_FETCH=true`. Dev servers and tests never fetch.
- A failed job is logged, sent to Sentry when `SENTRY_DSN` is set, and emailed to `ALERT_EMAIL`.
- `npm run fetch:new` runs the fetch once by hand.
- A judgment that is already published is never re-imported, because its paragraph text is frozen once readers can cite it (OV-10). Hide it first if it really needs re-parsing.
- `tests/int/fetch-new.int.spec.ts` runs the selection, limit, logging and no-draft rules offline with a stubbed mirror.

## Admin

The admin is Payload's, restyled to match the reader site (`src/app/(payload)/custom.scss`). It uses the same warm paper ground and near-black text, oxblood for actions, square corners, and Hind and Noto Sans (served by next/font through `src/components/admin/AdminFonts.tsx`). It is light only for now.

**`/admin` is the Desk**, a worklist that replaces Payload's grid of collection tiles (`src/components/admin/Dashboard.tsx`):

- A strip of counts at the top. Each count links to its list:
  - waiting to be published
  - briefs to review
  - open reader error reports
  - audio being made
  - audio jobs that failed
- The first few rows of each queue, each with its status tag:
  - Verified is solid green.
  - AI draft is a dashed oxblood border.
  - Import notes and sensitive flags are shown as tags.
- Recently edited briefs.
- A **System** panel showing:
  - the last daily fetch;
  - which translation and speech services are on, with a warning when a Sarvam key is missing;
  - whether AI drafting is on.
- **Everything**: every collection as a plain list, grouped as in the sidebar, with counts.

The sidebar opens with the workspace pages (Desk, Review queue, Usage report) above the collection groups. The current page is marked with an oxblood bar.

The login page and header use the LexBrief wordmark.

For a local admin account, set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env` and run `npm run seed:dev`.

## Review queue

**`/admin/review-queue`** (admin nav, staff only) is the reviewer's worklist, oldest first:

The top of the queue shows the last daily fetch.

1. **Waiting to be published.** Imported cases are still hidden. Each row shows its brief status, the import notes (paragraph-number gaps, LexBrief-numbered paragraphs) and any sensitive-case flag.
2. **Briefs not yet verified** on published cases.
3. **Error reports** from readers that nobody has resolved.

Publishing is still the `visibility` field on the case. Drafting a brief with AI happens on request (eng review D10): see [Drafting a brief with AI](#drafting-a-brief-with-ai). The queue says whether it is on.

Staff see totals at **`/admin/usage-report`** (linked in the admin nav): readers who came back within a week, and cases finished in under ten minutes. These are the memo's 29 January 2027 checks. `tests/int/events.int.spec.ts` covers the consent rule and the report query on fixture events.

## Drafting a brief with AI

Nothing is drafted on its own (eng review D10). A reviewer opens a judgment and clicks **Draft with AI** in the sidebar. The draft runs in the background, and the button shows its progress, its cost and a link to the brief. The result is saved as **AI draft** for a reviewer to edit and verify; readers never see it until the case is published.

Set it up under **Settings → AI services → Brief drafting**:

- Choose Anthropic and paste the API key. It is stored encrypted; `ANTHROPIC_API_KEY` in the environment is used if no key is saved.
- **Model** (eng review D12): Claude Sonnet 5.5 is the default. Opus 5.5 and Haiku 5.5 can also be chosen.
- **Daily spend cap** in rupees (eng review D5), the dollar rate used to convert prices, and the email address for alerts.

What the drafting does (`src/lib/ai/draft.ts`):

- It sends the whole judgment, each paragraph labelled with its anchor (`[o1-p168]`), and asks for a fixed JSON shape: summary, facts, issues, holding, ratio and obiter with their supporting paragraphs, and a two-minute audio script.
- Anchors that do not exist in the judgment are removed, and the button lists them.
- Sensitive cases are drafted without naming victims or children.
- On Sonnet and Opus, a request the model declines is retried on a fallback model in the same call. Haiku 5.5 has no such fallback.
- It never replaces a brief that is **In review** or **Verified**. Set the brief to **Flagged** first to redraft it.

**Cost control.** Every call is recorded in **Review → AI usage** with its tokens and cost in dollars and rupees, including calls that fail after being paid for. Before a call, the cost is estimated from the judgment's length. If today's spend plus that estimate would pass the cap, the draft is refused, and the admin gets one email that day (Resend, or the server log without `RESEND_API_KEY`). The cap resets at midnight India time; a cap of ₹0 turns drafting off.

**Tests.** `tests/int/draft.int.spec.ts` uses a stand-in client, so no key is needed and nothing is paid for. It covers:

- the request shape;
- the saved draft and anchor clean-up;
- not overwriting reviewed briefs;
- cost logging;
- the cap stopping at its limit, emailing once and resetting the next India day.

## AI services: translation and speech

The audio brief is made in the background once a reviewer marks a brief **Verified** and it has an audio script. Only reviewed text is ever read aloud.

Choose the services in the admin under **Settings → AI services** (admins only):

| Setting | Options |
|---|---|
| Translation (English script → Hindi, Tamil) | Off, **Self-hosted** (IndicTrans2), **Sarvam** (`sarvam-translate:v1` or `mayura:v1`) |
| Speech | Off, **Self-hosted** (Indic Parler-TTS), **Sarvam** (`bulbul:v3` or `bulbul:v4-flash`) |
| Languages | English, Hindi, Tamil (Hindi and Tamil need translation on) |
| Voices | A speaker name per language |

Pick a service, paste its key, save: the next verified brief uses it. Keys are encrypted (AES-256-GCM, from `AI_KEYS_SECRET` or `PAYLOAD_SECRET`) and never sent back to the browser; the form shows "•••• saved". Switching between self-hosted and Sarvam needs no code change (`src/lib/ai/providers.ts`).

How a brief becomes audio (`src/lib/ai/audio.ts`):

1. The English script is split into sentences, without breaking on "v.", "J.", "Art." and initials.
2. Each sentence is translated (Hindi, Tamil) and voiced separately, so the player can highlight the sentence being read.
3. The clips are joined with a short pause into one WAV, with each sentence's start and end recorded.
4. The file goes to `MEDIA_DIR` (served at `/media/...`) and an audio-brief row is saved per language. A language whose script and voice have not changed is skipped.

Run it: set `ENABLE_MEDIA_JOBS=true` on one server (the queue runs every minute), or make audio now with `npm run audio:make -- <judgment slug>`. The judgment page shows a language switch when there is audio in more than one language.

The open-source models run as their own container: see [services/indic-models](services/indic-models/README.md) (`docker compose --profile models up -d models`). Audio is stored on the server's disk by default (`MEDIA_DIR`). To use a bucket instead (Cloudflare R2, Backblaze B2 or AWS S3), set `MEDIA_STORAGE=s3` with `S3_ENDPOINT`, `S3_BUCKET` and the two key variables (`src/lib/storage.ts`):

- **With `MEDIA_PUBLIC_URL`** (the bucket's public or custom domain), players fetch audio straight from the bucket.
- **Without it**, `/media/...` reads the object from the bucket, so a private bucket works too.

Files already made keep the URL they were saved with.


**Legal translation check.** `services/indic-models/eval/milpac_eval.py` scores the translation models on legal text from MILPaC: 1,185 English→Hindi and 897 English→Tamil sentences from Acts, Competition Commission FAQs and intellectual-property texts. It reports chrF++ and BLEU. MILPaC is CC BY-NC-SA 4.0, so it is used only to measure, never to train. InLegalTrans is reported for reference only, because it was trained on 80% of MILPaC. Run it on Hugging Face Jobs (one A10G, about $1):

```
cd services/indic-models/eval
hf jobs uv run --secrets HF_TOKEN milpac_eval.py
```

## Reader pages

| Page | What it shows |
|---|---|
| `/` | **All** tab: search box and the Constitutional Law playlist |
| `/courts`, `/courts/[slug]` | **Courts** tab: each court with its published cases (filterable) and the judges most often on its benches |
| `/judges`, `/judges/[slug]` | **Judges** tab: an index by surname (or by number of cases), name search, and each judge's cases with "Often on the bench with" |
| `/cases` | **Cases** tab: every published judgment, filtered by court, judge, topic, statute, year range, Verified briefs only and With audio, sorted newest, oldest or A–Z |
| `/playlists`, `/playlists/[slug]` | **Playlists** tab: curated cases in study order (stored as `tracks`; old `/tracks/*` links redirect) |
| `/topics`, `/topics/[slug]` | **Topics** tab: areas of law with their playlists and cases |
| `/account` | **Account** tab: sign in or create an account; signed in, your library summary, privacy setting and sign out |
| `/judgments/[slug]` | Running head, BEFORE line, a **Full judgment (PDF)** button, the AI draft / Verified stamp, audio brief (or "coming soon"), tabs for Brief, Judgment (opinion outline and "go to a paragraph"), Cited and Ask, case details, copy citation, report an error |
| `/search?q=&type=` | Search from the header, with a scope. **All** shows matching topics, playlists, judges and courts above full-text results; **Cases** is full text only; Courts, Judges, Playlists and Topics open that tab with the query. A citation such as `(1978) 1 SCC 248` or `2017 INSC 801` goes straight to its case |
| `/sign-in` | Reader sign-in and sign-up (`?new=1`); Google appears when its keys are set |
| `/library` | The reader's saved cases with note counts |
| `/sources`, `/privacy` | Sources and licence; what is kept |

**Judges and courts.** Each judge shows a square tile with their initials. Staff can add a portrait in the admin (Judges → Portrait), but only with a credit, a licence and a link to the source; the credit is shown under the photo. Use photos you may republish, such as Wikimedia Commons files under CC BY or CC BY-SA. Photos from court websites are not licensed for reuse. Courts are shown as line drawings of their buildings (`CourtDrawing.tsx`); a new court gets a generic front until it has its own drawing.

Filters are plain GET forms, so every filtered list has its own URL and works without JavaScript. Each filter in use shows as a chip that removes it.

**Browse API.** The same data, as JSON, published cases only:

```
GET /api/browse/cases?q=&court=&judge=&topic=&statute=&from=&to=&verified=1&audio=1&sort=newest|oldest|title&page=&limit=
GET /api/browse/courts[?slug=]
GET /api/browse/judges[?slug=|?q=&court=&sort=name|cases]
GET /api/browse/topics[?slug=]
GET /api/browse/playlists[?topic=&q=]
GET /api/browse/filters
```

All of it is read from `src/lib/content/browse.ts`, which builds one index with access control on. Each request checks a fingerprint (count and last update of each collection), so a case a reviewer publishes is listed at once.

The judgment page does not carry the full text: for Puttaswamy that was about 0.8 MB of text before the page's own data, and is now about 55 KB. The full judgment opens as the court's PDF in a new tab. Paragraph links use the anchor scheme (`#o1-p185`) and open just that paragraph in a sheet (a bottom sheet on phones), loaded from `GET /api/paragraph?slug=…&anchor=…`, with **Read in the PDF, page N** to see it in context. Brief pinpoints, search results, notes and shared links all work this way.

Each paragraph stores the PDF page it starts on (`page`, set by the importer). For judgments imported before that, run `npm run backfill:pages`; it only sets pages and never touches paragraph text, so it is safe on published judgments.

The first visit to `/admin` asks you to create the first staff account (an admin).

## Content model

| Collection | What it holds |
|---|---|
| `judgments` | One Supreme Court judgment: title, citations, court, date, bench, subjects, statutes, cited cases. `visibility` is **hidden** until a reviewer publishes it. `sensitive` marks cases that need name masking. |
| `opinions` | Each opinion in a judgment (majority, concurring, dissenting), in order. |
| `paragraphs` | Numbered paragraphs. Anchor = opinion index + number (`o2-p14`), because numbering restarts in each opinion. |
| `briefs` | The structured brief (summary, facts, issues, holding, ratio, obiter, audio script). One `status`: Ingested → AI draft → In review → Verified → Flagged. Every save is versioned (audit log). |
| `audio-briefs` | The two-minute audio and its per-sentence timings. |
| `tracks` | Playlists: ordered cases on one line of doctrine, e.g. Constitutional Law, with a topic. |
| `error-reports` | "Report an error" submissions from readers; staff only can read them. |
| `courts`, `judges`, `subjects`, `statutes` | Reference data. Judges can carry a licensed portrait (with credit, licence and source). `subjects` are shown to readers as **Topics** and have a short description. |

**Publication rule:** reader pages, search, Ask and the sitemap read only through `src/lib/content`. It queries with access control on, so readers never see a hidden judgment, its paragraphs, audio, or a brief that is not "AI draft" or "Verified". `tests/int/content-access.int.spec.ts` checks this.

## Importing judgments

Judgments come from the [AWS Open Data mirror of Supreme Court judgments](https://registry.opendata.aws/indian-supreme-court-judgments/) (CC BY 4.0). Each one is identified by its data path (the SCR volume and pages), and an optional slug follows a colon:

```sh
npm run import:sc -- 2017_10_569_999:k-s-puttaswamy-v-union-of-india-2017
```

The importer downloads the metadata and PDF (cached in `.cache/sc`), extracts the text, removes running heads, page numbers and margin letters, and splits it into opinions and numbered paragraphs. Numbering restarts in each opinion, and quoted clauses numbered "1." are not mistaken for paragraphs. The judgment lands **hidden**, with an "Ingested" brief. Notes for the reviewer (paragraph-number gaps from OCR, sensitive-case signals) are stored on the judgment in the admin. Re-running replaces the paragraphs.

Judge names come from the court's Coram field. In old reports that field is OCR text, so names run into the case title or a page header ("B.P. Jeevan Reddy Bommai and Ors. V. Union of India"), several judges share one entry, and one judge can appear twice in different spellings. The importer cleans this (`cleanCoram` in `src/lib/import/metadata.ts`). For judges imported before that, `npm run tidy:judges -- dry-run` shows what would change and `npm run tidy:judges` fixes the benches and removes judge records nothing uses. It changes bench links only, never judgment text.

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

CI (`.github/workflows/ci.yml`, on pull requests and pushes to `Shu/main`) runs lint, type checks, migrations on an empty database, integration tests, the production build, a smoke test of `/health`, `/admin` and `/api`, then the browser tests.

## Health

`GET /health` returns `{"ok":true,"database":"up","pgvector":true}`, or 503 if the database or pgvector is missing.

## Production

Everything for one server is in `deploy/` (architecture.md, stage 1). Nothing is hosted yet: the host, database and domain are decisions D1–D3 in `docs/functional-spec.md`.

**What runs**

| Container | Image | Job |
|---|---|---|
| `caddy` | caddy:2 | HTTPS (certificates renewed by itself), gzip/zstd, long cache on hashed assets, `www` → bare domain |
| `web` | `ghcr.io/…/lexbrief` | Reader site, admin and APIs. Runs no job queues |
| `worker` | same image, `APP_ROLE=worker` | Daily fetch, audio and drafting queues |
| `migrate` | `…/lexbrief-migrate` | `payload migrate`, once per deploy, before the new version starts |
| `backup` | `deploy/backup` | Nightly `pg_dump` to a separate S3-compatible bucket |
| `postgres` | pgvector:pg17 | Only with `--profile selfhosted-db`, when there is no managed database |

**Set up a server once**

1. A Linux VPS with Docker. Copy `deploy/.env.production.example` to `/opt/lexbrief/.env`, fill it in, `chmod 600` it. Generate secrets with `openssl rand -base64 48`.
2. Point the domain at the server (through Cloudflare, SSL mode "Full (strict)").
3. In GitHub, add the environment `production` with secrets `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`, `GHCR_READ_TOKEN` and the variable `DOMAIN`.

**Release**: push a tag (`git tag v1.0.0 && git push lexbrief v1.0.0`). `.github/workflows/deploy.yml` builds both images, pushes them to GHCR, copies `deploy/` to the server and runs `deploy.sh`: pull, migrate, start, health-check through Caddy. If the new version isn't healthy in two minutes, it goes back to the previous one. "Run workflow" redeploys any tag, to production or staging.

**Restore a backup**: download the `.dump` from the backup bucket, then `pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" lexbrief-<time>.dump`. Try it on staging once a month.

**A short demo on a subdomain (Hostinger VPS)**

For a month-long demo, `deploy/demo/` runs everything on one small VPS: Caddy for HTTPS, the app built on the server from this repository, and Postgres beside it. Search engines are kept out (`APP_ENV=demo`). It has no off-site backups and no separate worker, so it isn't the production setup.

It needs a Hostinger **VPS** (KVM 2 or bigger, Ubuntu with Docker). Hostinger's shared, Business and Cloud web hosting can't run Postgres or Docker.

1. **Subdomain**: in hPanel → Domains → the domain → DNS, add an `A` record: name `lexbrief`, value = the VPS's IP address. The main website isn't affected.
2. **Your cases**: on your computer, `npm run db:export`. This writes `lexbrief.dump` (cases, briefs, judges, staff and reader accounts; no login sessions). Copy it to the server: `scp lexbrief.dump root@<vps-ip>:~/`
3. **On the server** (SSH in as root):
   ```sh
   git clone https://github.com/shubhammsharma137-jpg/Lexbrief.git && cd Lexbrief/deploy/demo
   cp .env.example .env && nano .env      # set DOMAIN and NEXT_PUBLIC_SERVER_URL to the subdomain
   ./setup.sh ~/lexbrief.dump              # secrets are generated; first build takes 5-10 minutes
   ```
   It prints `live at https://lexbrief.<your-domain>` when the site answers. Staff sign in at `/admin` with the same accounts as on your computer.
4. **Update**: `git pull && ./setup.sh` (without the dump, so the server's data stays).
5. **End the demo**: `docker compose down -v` deletes the containers and the data, then remove the DNS record.

If the site doesn't answer: check that the DNS record has spread (`nslookup lexbrief.<your-domain>`), that the VPS firewall allows ports 80 and 443, and `docker compose logs web caddy`.

**Safety built into the app**

- **Settings check**: with `APP_ENV=production` the server refuses to start if a secret is missing, short or a placeholder, or the site URL isn't `https://` (`src/lib/env.ts`). Missing email, Sentry or bucket settings are warnings.
- **Headers**: HSTS, `nosniff`, `X-Frame-Options: DENY`, a referrer policy, a permissions policy, and a Content-Security-Policy on reader pages (`next.config.ts`; production builds only).
- **Rate limits** per address on error reports, data export, events, paragraph and browse APIs and search (`src/proxy.ts`, `src/lib/rate-limit.ts`), on top of Better Auth's own limits. Cloudflare's rules are the first line.
- **Errors**: every server error is one JSON log line; with `SENTRY_DSN` it also goes to Sentry, with no SDK in the bundle (`src/lib/monitoring.ts`, `src/instrumentation.ts`).
- **Search engines**: `/sitemap.xml` lists published pages only; `/robots.txt` closes the admin, APIs and account pages, and closes the whole site on anything that isn't `APP_ENV=production`. Each case has a share card image, Open Graph tags and schema.org structured data.
