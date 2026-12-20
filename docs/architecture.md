# LexBrief architecture

LexBrief is a mobile-first study tool on Supreme Court of India judgments for Indian
law students. This document has two parts:

1. **[Current platform](#part-1-current-platform-as-built)**: what is built, as of commit `c22e156` (20 Dec 2026).
2. **[Target platform](#part-2-target-platform)**: the platform as it should run in production and as it grows, with every cloud, VPS and AI service named and placed.

The companion document [functional-spec.md](functional-spec.md) describes what each
part does for readers and staff, now and later, with IDs that match this document.

Prices in Part 2 are planning estimates in Indian rupees at December 2026 rates, rounded
and excluding GST. Check each provider's price page before you commit to one.

---

## Part 1. Current platform (as built)

### 1.1 Summary

| | |
|---|---|
| Stage | First release, about 65–70% done. Runs locally and in CI; **not deployed yet** |
| Code | One Next.js 16 app with Payload CMS 3.96 inside it, plus one Python model service |
| Size | About 10,300 lines of TypeScript, 14 database migrations, 21 test files |
| Content | 8 published judgments (6 landmark Constitution cases plus test material), 47 judges, 7 topics, 3 playlists |
| Repository | `github.com/shubhammsharma137-jpg/Lexbrief`, default branch `Shu/main` |

### 1.2 System context

```mermaid
flowchart LR
  student([Law student<br/>phone or laptop])
  staff([Staff: admin,<br/>legal reviewer])

  subgraph LexBrief
    app[Next.js + Payload app<br/>reader site, admin, APIs, jobs]
    db[(Postgres 17<br/>+ pgvector)]
    media[(Media store<br/>local disk or S3-compatible)]
    models[Indic model service<br/>FastAPI, Python]
  end

  aws[(AWS Open Data<br/>Indian SC judgments<br/>CC BY 4.0)]
  anthropic[Anthropic API<br/>Claude]
  sarvam[Sarvam AI API]
  google[Google OAuth]
  resend[Resend email]
  hf[Hugging Face Hub<br/>model weights]

  student -- HTTPS --> app
  staff -- HTTPS /admin --> app
  app --> db
  app --> media
  app -- daily fetch, import --> aws
  app -- brief drafting --> anthropic
  app -- translate + speech<br/>option A --> sarvam
  app -- translate + speech<br/>option B --> models
  models -- downloads weights --> hf
  app -- reader sign-in --> google
  app -- staff alerts, mail --> resend
```

### 1.3 Containers and code layout

```mermaid
flowchart TB
  subgraph next["Next.js 16 app (Node 24, one process)"]
    direction TB
    fe["Reader site<br/>src/app/(frontend)"]
    admin["Payload admin<br/>/admin, src/components/admin"]
    api["Route handlers<br/>src/app/api/*"]
    payloadapi["Payload REST + GraphQL<br/>/api/(collections)"]
    jobs["Payload jobs queue<br/>daily, media, drafting"]
    lib["Domain modules<br/>src/lib/*"]
  end
  pg[(Postgres 17 + pgvector<br/>Docker: pgvector/pgvector:pg17)]
  store[(Media: ./media or<br/>R2 / B2 / S3 bucket)]
  svc["services/indic-models<br/>FastAPI, PyTorch CPU<br/>Docker profile 'models'"]

  fe --> lib
  api --> lib
  admin --> payloadapi
  jobs --> lib
  lib --> pg
  payloadapi --> pg
  lib --> store
  lib --> svc
```

| Part | Where | What it does |
|---|---|---|
| Reader site | `src/app/(frontend)` | 16 pages: home (All), Courts, Judges, Cases, Playlists, Topics, Account, judgment, search, library, sign-in, sources, privacy. Server-rendered React; small client components for tabs, audio, sheets |
| Admin | `/admin` (Payload) | Staff worklist desk, review queue, collections, AI settings, "Draft with AI" button, LexBrief wordmark |
| Route handlers | `src/app/api` | `browse/[kind]` (public JSON), `paragraph` (one paragraph for the sheet), `drafts` (staff), `events` (consented usage), `reader-auth/[...all]` (Better Auth) |
| Jobs | `payload.config.ts` tasks | `fetchNewJudgments` (daily 01:30), `generateAudio`, `draftBrief`; queues run by cron when `ENABLE_DAILY_FETCH` / `ENABLE_MEDIA_JOBS` are on |
| Content access | `src/lib/content` | The only way reader pages read content. Queries with access control on, so a hidden judgment, its paragraphs, audio or an unverified brief never reaches a reader |
| Browse index | `src/lib/content/browse.ts` | One in-memory index of published cases, courts, judges, topics and playlists, rebuilt when a fingerprint of the source tables changes |
| Search | `src/lib/content/search.ts` | Postgres full-text search: stored `tsvector` columns on paragraphs and judgments, `websearch_to_tsquery`, ranked with `ts_rank_cd`; citations jump straight to the case |
| Import | `src/lib/import` | Downloads judgment metadata and PDF from AWS Open Data, extracts text (`unpdf`), strips running heads, splits into opinions and numbered paragraphs, cleans the bench (Coram) names, flags sensitive cases |
| AI | `src/lib/ai` | Brief drafting with Claude (daily spend cap in INR, cost recorded per draft), translation and speech through Sarvam or the self-hosted service, keys encrypted at rest with `AI_KEYS_SECRET` |
| Reader accounts | `src/lib/auth`, `src/lib/library` | Better Auth (email + password, Google optional); saved cases and paragraph notes, owner-only queries |
| Events | `src/lib/events` | First-party usage events, written only after the reader says yes in the consent prompt |
| Storage | `src/lib/storage.ts` | `MEDIA_STORAGE=local` (disk) or `s3` (Cloudflare R2, Backblaze B2, AWS S3) for audio and uploads |
| Model service | `services/indic-models` | FastAPI: `POST /translate` (IndicTrans2), `POST /speak` (Indic Parler-TTS), `GET /health`; bearer-token protected; CPU-only PyTorch image (2.9 GB) |

### 1.4 Data model

Fifteen Payload collections, one global, plus Better Auth and library tables.

```mermaid
erDiagram
  COURTS ||--o{ JUDGMENTS : decides
  COURTS ||--o{ JUDGES : "sits on"
  JUDGMENTS }o--o{ JUDGES : bench
  JUDGMENTS }o--o{ SUBJECTS : "topics"
  JUDGMENTS }o--o{ STATUTES : cites
  JUDGMENTS ||--o{ OPINIONS : has
  JUDGMENTS ||--o{ PARAGRAPHS : has
  JUDGMENTS ||--o| BRIEFS : "brief (versioned)"
  JUDGMENTS ||--o{ AUDIO_BRIEFS : "per language"
  JUDGMENTS ||--o{ ERROR_REPORTS : "reported on"
  TRACKS }o--o{ JUDGMENTS : "playlist items"
  TRACKS }o--o| SUBJECTS : topic
  JUDGES }o--o| MEDIA : portrait
  READERS ||--o{ SAVED_CASES : saves
  READERS ||--o{ NOTES : writes
  READERS ||--o| CONSENT : decides
  READERS ||--o{ EVENTS : "only with consent"
```

| Collection | Purpose |
|---|---|
| `judgments` | Title, citations, court, decision date, bench, topics, statutes, source PDF URL, `visibility` (hidden until a reviewer publishes), `sensitive` flag, reviewer notes from the importer |
| `opinions`, `paragraphs` | Each opinion in order; numbered paragraphs with anchor `o{opinion}-p{number}` and the PDF page they start on; `tsvector` for search |
| `briefs` | Summary, facts, issues, holding, ratio, obiter, audio script; status Ingested → AI draft → In review → Verified → Flagged; every save versioned |
| `audio-briefs` | Audio file per language (en, hi, ta), duration, per-sentence timings |
| `courts`, `judges`, `subjects` (Topics), `statutes` | Reference data. Judges may carry a licensed portrait with credit, licence and source |
| `tracks` (Playlists) | Ordered cases on one line of doctrine, with notes |
| `error-reports` | Readers' "Report an error" submissions, staff-only |
| `fetch-runs` | Log of each daily fetch |
| `ai-usage` | Each AI call: model, tokens, cost in INR, who asked |
| `staff`, `media` | Staff accounts (admin, reviewer); uploads |
| Global `ai-settings` | Drafting model and daily cap, translation and speech providers, encrypted keys |

### 1.5 Key flows

**Ingest and publish**

```mermaid
sequenceDiagram
  participant Cron as Daily job (01:30)
  participant Imp as Importer
  participant AWS as AWS Open Data
  participant DB as Postgres
  participant Rev as Reviewer (admin)
  participant AI as Claude
  Cron->>Imp: fetchNewJudgments
  Imp->>AWS: metadata + PDF
  Imp->>DB: judgment (hidden), opinions, paragraphs, brief "Ingested"
  Rev->>AI: Draft with AI (only on request, under daily cap)
  AI-->>DB: brief "AI draft" + cost in ai-usage
  Rev->>DB: edit, verify, publish
  Note over DB: Only now can readers see it
```

**Reader reads a case**: the page renders server-side from `src/lib/content`; paragraph
links (`#o2-p14`) open a sheet loaded from `GET /api/paragraph`, with "Read in the PDF, page N";
the audio player shows sentence-synced text; signed-in readers save, note and cite.

**Audio brief**: `generateAudio` takes the verified brief's script → translation
(Sarvam or IndicTrans2) → speech (Sarvam or Indic Parler-TTS) → WAV concatenation →
media store → `audio-briefs` row with sentence timings.

### 1.6 AI models in use

| Use | Model | Where it runs | Status |
|---|---|---|---|
| Brief drafting | Claude Sonnet 5.5 by default; Opus 5.5 and Haiku 5.5 selectable in admin | Anthropic API | Built; off until an API key is added. Daily cap in INR |
| English → Hindi / Tamil translation | `ai4bharat/indictrans2-en-indic-dist-200M` (or Sarvam Translate) | Self-hosted model service (CPU) or Sarvam API | Built. Legal-text accuracy check on MILPaC written, results pending |
| Text to speech | `ai4bharat/indic-parler-tts` (or Sarvam Bulbul) | Self-hosted (needs a GPU to be practical) or Sarvam API | Built; no audio produced at scale yet |
| Search | None: Postgres full-text | Postgres | Built. `pgvector` installed, embeddings not chosen yet |

### 1.7 Security and privacy as built

- **Published-only**: every reader path reads through `src/lib/content` with access control on; tested in `tests/int/content-access.int.spec.ts`.
- **Staff vs readers**: two separate account systems. Payload `staff` with roles (admin, reviewer) for `/admin`; Better Auth for readers. Staff cookies are trusted only from the configured server URL.
- **Reader data**: library queries always filter by the reader's id; usage events need a recorded "yes".
- **Secrets**: `.env` (never committed); AI provider keys are stored encrypted in the database with `AI_KEYS_SECRET`; the model service checks a bearer token.
- **Licences**: judgment text from AWS Open Data (CC BY 4.0), credited on `/sources`; judge portraits need a credit, licence and source before they save.

### 1.8 Build, test and delivery

| | |
|---|---|
| Local | `docker compose up` for Postgres (port 54329) and, with `--profile models`, the model service; `npm run dev` |
| Tests | Vitest integration tests against a real Postgres (117), Playwright end-to-end (25), pytest for the model service |
| CI | GitHub Actions `ci.yml`: install, lint, typecheck, migrate, integration tests, build, smoke test, Playwright; model service tests in a second job |
| Image | `Dockerfile`: Next.js standalone build on `node:24-alpine`, port 3000 |
| Branches | Every branch starts with `Shu/` (enforced by a pre-push hook); `Shu/main` is the default |
| Deploy | Built, not hosted: `deploy/` (Caddy, web, worker, migrate, backup) and `deploy.yml` (tag → GHCR → SSH → health check → rollback). Waits on decisions D1–D3 |

### 1.9 Known gaps

| Gap | Effect |
|---|---|
| No server or domain yet | Nobody outside can use it yet; the deploy, backup and monitoring code is ready |
| Rate limits are per process | Fine for one or two app servers; Redis past that (stage 3) |
| Browse index is in memory per process | Fine for thousands of cases; needs SQL aggregates past ~20,000 |
| No embeddings | Search is keyword-only; "Ask this case" can't be built yet |
| Audio needs a GPU or Sarvam credits | Audio briefs exist only as tests |
| Some OCR-damaged author names | A few old opinions need their author set by hand in the admin |
| Supreme Court only, English UI only | |

---

## Part 2. Target platform

### 2.1 Principles

1. **Keep one app.** The Next.js + Payload app stays the centre. Split out only what has a different load shape: background jobs and GPU work.
2. **Data stays in India.** Reader accounts, notes and usage events live in an Indian region (Mumbai or Hyderabad), in line with the DPDP Act 2023.
3. **Every AI output is labelled and reviewed.** Drafts stay "AI draft" until a reviewer verifies them; answers in "Ask this case" cite paragraphs that exist.
4. **Each external service is behind one interface**, so it can be swapped from the admin or an env var (as translation and speech already are).
5. **Pay for GPUs only while they work.** Serverless GPU or a provider API, never an idle GPU server.

### 2.2 Stages at a glance

| Stage | When | Readers | Shape |
|---|---|---|---|
| **0. Now** | Dec 2026 | none (local) | One app, local Docker Postgres, no hosting |
| **1. Launch** | next | up to ~5,000 a month | One VPS for app + worker, managed Postgres, R2 + Cloudflare CDN, Sentry, backups |
| **2. Grow** | after launch | ~5,000–50,000 a month | Worker split out, embeddings + hybrid search, "Ask this case", serverless GPU for audio, High Courts, Hindi/Tamil interface |
| **3. Scale** | when needed | 50,000+ a month | 2+ app servers behind a load balancer, read replica, Redis, dedicated search if Postgres is not enough |

### 2.3 Stage 1: launch architecture

```mermaid
flowchart TB
  user([Readers and staff])
  subgraph cf[Cloudflare]
    dns[DNS + TLS + WAF]
    cdn[CDN cache<br/>static assets, audio]
  end
  subgraph vps["VPS: 4 vCPU / 8 GB, Mumbai or Bangalore (Docker Compose)"]
    caddy[Caddy reverse proxy]
    web["web: Next.js + Payload<br/>2 Node processes"]
    worker["worker: same image,<br/>runs job queues only"]
  end
  pg[(Managed Postgres 17 + pgvector<br/>Mumbai, daily backups + PITR)]
  r2[(Cloudflare R2<br/>audio, portraits, PDFs cache)]
  b2[(Backblaze B2 or R2 bucket<br/>off-site DB dumps)]
  sentry[Sentry: errors]
  uptime[Better Stack or UptimeRobot:<br/>uptime + status page]
  gh[GitHub Actions + GHCR]
  anthropic[Anthropic API]
  sarvam[Sarvam AI API]
  resend[Resend]
  google[Google OAuth]
  aws[(AWS Open Data)]

  user --> dns --> cdn --> caddy --> web
  web --> pg
  worker --> pg
  web --> r2
  worker --> r2
  r2 --> cdn
  worker --> aws
  worker --> anthropic
  worker --> sarvam
  web --> resend
  web --> google
  web -.-> sentry
  worker -.-> sentry
  uptime -.-> cdn
  gh -- build image, ssh deploy --> vps
  pg -- nightly pg_dump --> b2
```

**Services and why**

| Layer | Choice | Alternatives | Why | Est. cost / month |
|---|---|---|---|---|
| VPS | Hetzner CPX31 (4 vCPU, 8 GB; nearest region Singapore) **or** DigitalOcean / Linode Bangalore, AWS Lightsail Mumbai | Vercel + separate worker | One Docker host runs web + worker cheaply; Indian region keeps latency low for students | ₹1,500–4,000 |
| Reverse proxy, TLS | Caddy on the VPS, Cloudflare in front | Nginx + certbot | Automatic certificates, tiny config | free |
| DNS, CDN, WAF | Cloudflare (free or Pro) | AWS CloudFront | Caches static assets and audio at Indian edges, hides the VPS IP, basic bot protection | ₹0–2,000 |
| Database | Managed Postgres 17 with pgvector in Mumbai: AWS RDS (db.t4g.small), DigitalOcean Managed Postgres (Bangalore), or Neon (AWS ap-south-1) | Postgres on the VPS with WAL-G backups | Point-in-time recovery and patching without running it yourself; pgvector needed for stage 2 | ₹1,500–4,500 |
| Object storage | Cloudflare R2 (already supported: `MEDIA_STORAGE=s3`) | Backblaze B2, AWS S3 | No egress fees for audio streamed to readers | ₹0–500 |
| Backups | Managed DB snapshots + nightly `pg_dump` to a second provider (B2) | | A copy outside the main provider | ₹100–300 |
| Email | Resend (already wired) | AWS SES Mumbai | Password reset, verification, staff alerts | ₹0–1,700 |
| Errors | Sentry (Next.js + Python SDKs) | GlitchTip self-hosted | Stack traces for web, worker, model service | ₹0–2,200 |
| Uptime, logs | Better Stack (uptime + logs) or UptimeRobot + Docker logs | Grafana Cloud | Alerts when the site or a job fails | ₹0–2,000 |
| CI/CD | GitHub Actions (exists) → image to GitHub Container Registry → deploy over SSH (`docker compose pull && up -d`) or Kamal | Coolify on the VPS | Same image tested in CI goes to production; migrations run before the new container starts | free |
| Secrets | `.env` on the VPS (root-only), GitHub environment secrets for deploy | Doppler, 1Password | Small team; keys already encrypted in DB where staff edit them | free |
| AI drafting | Anthropic API, Claude Sonnet 5.5 (admin-selectable) | | Already built; daily INR cap | capped in admin, e.g. ₹1,000–5,000 |
| Translation + speech | Sarvam AI API | self-hosted on GPU (stage 2) | No GPU to run at launch; switch is one admin setting | pay per character |
| **Total (excluding AI usage)** | | | | **about ₹3,500–15,000** |

**Changes in code for stage 1**

| Change | Detail |
|---|---|
| Worker process | Run the same image with a `worker` command that runs `payload jobs:run` for the `daily`, `media` and `drafting` queues; turn job autorun off in the web container |
| Health and readiness | `/health` exists; add it to Caddy and the uptime checks |
| Production settings | `NEXT_PUBLIC_SERVER_URL`, cookie domain, `MEDIA_STORAGE=s3`, `MEDIA_PUBLIC_URL` on the CDN, Sentry DSN |
| Rate limits | Sign-in, error reports, `/api/browse`, `/api/paragraph`: limit at Cloudflare first, in-app later |
| Deploy workflow | `.github/workflows/deploy.yml`: on a tag, build, push to GHCR, SSH, migrate, swap container, smoke test, roll back on failure |
| Backups test | Monthly restore of the latest dump into a scratch database |

### 2.4 Stage 2: grow (AI features, more content)

```mermaid
flowchart TB
  user([Readers]) --> cf[Cloudflare]
  cf --> web[web x1-2<br/>Next.js + Payload]
  subgraph workers[Worker host]
    jw[jobs worker<br/>import, drafting, audio orchestration]
    ew[embedding worker<br/>batch + on publish]
  end
  web --> pg[(Postgres + pgvector<br/>FTS + vector indexes)]
  jw --> pg
  ew --> pg
  web -- "Ask this case:<br/>retrieve paragraphs" --> pg
  web -- "answer with<br/>paragraph citations" --> claude[Anthropic API<br/>Claude Sonnet 5.5 / Haiku 5.5]
  jw --> claude
  ew --> emb[Embedding model<br/>self-hosted BGE-M3 on CPU or<br/>hosted API]
  jw --> gpu[Serverless GPU<br/>Modal / RunPod / HF Endpoints<br/>IndicTrans2 1B + Indic Parler-TTS]
  jw --> sarvam[Sarvam API<br/>fallback]
  jw --> courts[(High Court sources)]
  jw --> r2[(R2: MP3 audio)]
  r2 --> cf
```

| Capability | Design | Services and models | Est. cost / month |
|---|---|---|---|
| **Hybrid search** | Paragraph embeddings in `pgvector` (HNSW index); query = full-text rank + vector similarity, merged with reciprocal rank fusion; citations still jump straight to the case | `BAAI/bge-m3` (multilingual, handles Hindi and Tamil queries) self-hosted on the worker's CPU for batches, or a hosted embedding API. Evaluate a legal-domain model (e.g. Voyage `voyage-law-2`) on Indian judgments before choosing | ₹0 (self-hosted) to ₹1,000 |
| **Ask this case** | Retrieve the top paragraphs of one judgment (vector + keyword), send them to Claude with instructions to answer only from them and cite `o{n}-p{m}` anchors; server checks every cited anchor exists in the case and drops any that don't; answers labelled AI; per-reader daily limit | Claude Sonnet 5.5 (quality) or Haiku 5.5 (cost), chosen in admin like drafting; prompt caching for the case text | ₹2,000–15,000 depending on use, capped in admin |
| **Audio at scale** | Worker sends each verified brief to a serverless GPU function; output encoded to MP3 (64–96 kbps mono) and stored on R2; sentence timings kept | `ai4bharat/indictrans2-en-indic-1B` (or dist-200M if MILPaC shows no gain) and `ai4bharat/indic-parler-tts` on Modal, RunPod Serverless or Hugging Face Inference Endpoints (scale to zero); Sarvam stays as fallback | ₹1,000–6,000 |
| **Name masking** | For `sensitive` cases (sexual offences, minors), mask names of victims and minors before publishing: rule-based detection from the importer's signals, an AI pass that proposes spans, reviewer confirms; masked text is what readers and search see | Claude Haiku 5.5 for span proposals; reviewer in admin | small |
| **High Courts** | One importer per source behind the existing `import` interface; courts already modelled; court drawings added per court | Court and eCourts/NJDG sources (check terms per court) | — |
| **Hindi and Tamil interface** | `next-intl` message files; Noto Sans Devanagari and Tamil already in the type plan | | — |
| **Worker split** | Jobs move to their own container (or VPS when CPU-bound); web scales separately | Second VPS 2–4 vCPU | ₹1,000–3,000 |
| **Analytics** | Aggregate the consented first-party events into daily tables for staff dashboards; no third-party trackers | Postgres + admin views | — |

### 2.5 Stage 3: scale

```mermaid
flowchart LR
  cf[Cloudflare<br/>CDN + load balancing] --> w1[web 1]
  cf --> w2[web 2..n]
  w1 --> pgp[(Postgres primary)]
  w2 --> pgr[(Read replica)]
  w1 --> redis[(Redis / Valkey<br/>cache, rate limits, sessions)]
  w2 --> redis
  wk[workers] --> pgp
  wk --> q[(Job queue<br/>Postgres or Redis)]
  pgp --> pgr
  w1 -.-> search[(Optional: OpenSearch or Typesense<br/>only if Postgres search is too slow)]
```

| Trigger | Change |
|---|---|
| p95 page time over 500 ms, or CPU over 70% on one app server | Second web server; Cloudflare load balancing; sessions already in the database |
| Database read load | Read replica for reader pages and search; writes stay on primary |
| Over ~20,000 judgments | Browse counts move from the in-memory index to SQL aggregates or materialised views |
| Search p95 over 300 ms | Tune indexes first; then a dedicated search engine (Typesense or OpenSearch) |
| Many concurrent "Ask" requests | Redis for per-reader limits and caching repeated questions |
| Institutional customers | SSO for colleges (Google Workspace / Microsoft Entra via Better Auth plugins) |

### 2.6 AI model map (target)

| Task | Primary | Fallback | Runs on | Guardrail |
|---|---|---|---|---|
| Brief drafting | Claude Sonnet 5.5 | Claude Opus 5.5 for long or hard cases | Anthropic API | Labelled AI draft; reviewer must verify; INR daily cap |
| Ask this case | Claude Sonnet 5.5 / Haiku 5.5 | — | Anthropic API | Answers only from retrieved paragraphs; every citation checked; per-reader limit |
| Name-masking proposals | Claude Haiku 5.5 | rules only | Anthropic API | Reviewer confirms every mask |
| Embeddings | BGE-M3 | hosted embedding API | Worker CPU | Re-embed when the model changes (version stored per row) |
| Translation en→hi, en→ta | IndicTrans2 (1B or dist-200M, per MILPaC result) | Sarvam Translate | Serverless GPU | Reviewer spot-checks; legal glossary |
| Speech hi, ta, en | Indic Parler-TTS | Sarvam Bulbul | Serverless GPU | Audio only from a verified brief |

### 2.7 Environments

| Env | Where | Data |
|---|---|---|
| Local | Developer laptop, Docker Postgres | Seed data |
| CI | GitHub Actions, service container Postgres | Test data, created and removed per test |
| Staging | Same VPS (separate compose project and database) or a small second VPS; `staging.` subdomain | Copy of production content, no reader accounts |
| Production | Stage 1 stack above | Real |

### 2.8 Security plan

| Area | Plan |
|---|---|
| Network | Only Cloudflare IPs may reach the VPS on 443; SSH by key only, from allowed IPs; database not public (private network or IP allow-list) |
| App | Rate limits; CSRF protection (Payload + Better Auth); Content-Security-Policy header; staff admin behind Cloudflare Access (optional) |
| Secrets | Rotate `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`, `AI_KEYS_SECRET` on any leak; the Hugging Face token pasted in chat earlier should be deleted and replaced |
| Data | DPDP: notice and consent (built), export and delete-my-account (to build), data in India, breach procedure |
| Supply chain | Dependabot on npm and pip; image scan in CI |
| AI | Spend caps; prompts never include reader personal data; outputs labelled |

### 2.9 Migration path from now to stage 1

1. Pick VPS, managed Postgres and domain (decisions in the functional spec, section 6).
2. Add the worker command and `deploy.yml`; build the image in CI and push to GHCR.
3. Create R2 bucket and Cloudflare zone; set `MEDIA_STORAGE=s3`.
4. Create the production database, enable `vector`, run migrations, import the six landmark cases, have a reviewer verify and publish.
5. Sentry, uptime checks, nightly backup and one restore test.
6. Soft launch to a small group of students; watch errors and costs for two weeks.
