# LexBrief functional specification

What LexBrief does for each kind of user, **now** (as built at commit `c22e156`, 20 Dec 2026)
and **later** (stages 1–3 in [architecture.md](architecture.md)). Section 5 puts the two side by
side so you can choose the next step; section 6 lists the decisions that need you.

**Status keys:** ✅ built and tested · 🟡 built, needs setup or content · ⏳ planned · 💡 proposed (needs your decision)

---

## 1. Product

**What it is.** A study tool on Supreme Court of India judgments for Indian law students. Each
landmark case has a structured brief checked by a legal reviewer, a two-minute audio brief, and
links into the exact paragraphs of the judgment.

**Who it is for**

| Role | Who | Signs in with | Can do |
|---|---|---|---|
| Reader (guest) | Any student | — | Read, listen, search, browse everything published |
| Reader (signed in) | Student with an account | Email + password, or Google | Also save cases, write notes, resume, share consented usage |
| Reviewer | Legal reviewer on staff | Staff account at `/admin` | Draft with AI, edit and verify briefs, publish judgments, handle error reports |
| Admin | Owner | Staff account (admin role) | Everything, plus AI settings, spend caps, staff accounts |

**Rules that apply everywhere**

- **R1 Published only.** Readers never see a judgment, paragraph, audio or brief that is not published (briefs: only "AI draft" or "Verified").
- **R2 AI is labelled.** Anything an AI wrote is labelled "AI draft" until a reviewer verifies it.
- **R3 Nothing drafted on its own.** AI drafting runs only when a reviewer asks, within a daily spend cap.
- **R4 Source first.** The court's PDF and paragraph numbers are the authority; briefs point to them.
- **R5 Consent.** Usage events are recorded only after the reader says yes; no third-party trackers.

---

## 2. Current features (as built)

### 2.1 Navigation and browse (reader)

| ID | Feature | Status | Detail |
|---|---|---|---|
| NAV-1 | Header | ✅ | Wordmark, scoped search (All, Cases, Courts, Judges, Playlists, Topics) from 768px, Sign in or Library |
| NAV-2 | Browse tabs | ✅ | All · Courts · Judges · Cases · Playlists · Topics · Account, each with an icon; current tab underlined; scrolls sideways on phones and keeps the current tab in view |
| NAV-3 | Footer | ✅ | Study links (Playlists, Topics, Judges, All cases), Sources and licence, Privacy |
| BRW-1 | All (home) | ✅ | Search box with citation lookup, Constitutional Law playlist as a casebook list |
| BRW-2 | Courts | ✅ | List with building drawing, case and judge counts, years; court page with its cases (filterable) and "Most often on the bench" grid |
| BRW-3 | Judges | ✅ | A–Z index by surname (or by number of cases), name search, court filter; initials tile or licensed portrait; judge page with cases and "Often on the bench with" |
| BRW-4 | Cases | ✅ | Every published case; filters: title/party/citation, court, judge, topic, statute, year range, Verified briefs only, With audio; sort newest/oldest/A–Z; 20 per page |
| BRW-5 | Filter chips | ✅ | Each active filter is a chip that removes itself; Clear all; every filtered list has its own URL; works without JavaScript |
| BRW-6 | Playlists | ✅ | Curated cases in study order with notes; filter by topic; old `/tracks/*` links redirect |
| BRW-7 | Topics | ✅ | Areas of law with descriptions, their playlists and cases |
| BRW-8 | Browse API | ✅ | `GET /api/browse/{cases,courts,judges,topics,playlists,filters}`, published only, slugs not ids |

### 2.2 Reading a judgment (reader)

| ID | Feature | Status | Detail |
|---|---|---|---|
| JDG-1 | Case head | ✅ | Running head with citation, BEFORE line (bench), decision date, AI draft / Verified stamp |
| JDG-2 | Full judgment | ✅ | "Full judgment (PDF)" opens the court's PDF; the page itself stays small (~55 KB for Puttaswamy) |
| JDG-3 | Brief tab | ✅ | Summary, Held, Ratio, Obiter, key paragraphs, each pointing to paragraph anchors |
| JDG-4 | Judgment tab | ✅ | Opinion outline (majority, concurring, dissenting), "go to a paragraph" |
| JDG-5 | Paragraph sheet | ✅ | `#o2-p14` links open one paragraph in a sheet (bottom sheet on phones) with "Read in the PDF, page N"; shareable |
| JDG-6 | Audio brief | 🟡 | Player with sentence-synced text, English/Hindi/Tamil; shows "coming soon" until audio is generated |
| JDG-7 | Cited tab | ✅ | Cases this judgment cites |
| JDG-8 | Ask this case tab | ⏳ | Placeholder: "Coming in the next release" |
| JDG-9 | Cite | ✅ | Copy citation in standard form |
| JDG-10 | Report an error | ✅ | Reader describes a mistake; goes to staff |
| JDG-11 | Keyboard and screen readers | ✅ | Tabs with arrow keys, labelled controls, 44px touch targets |

### 2.3 Search (reader)

| ID | Feature | Status | Detail |
|---|---|---|---|
| SRC-1 | Full-text search | ✅ | Over published paragraphs and titles, highlighted snippets |
| SRC-2 | Citation lookup | ✅ | `(1978) 1 SCC 248` or `2017 INSC 801` goes straight to the case |
| SRC-3 | Scoped search | ✅ | All shows matching topics, playlists, judges and courts above case results; other scopes open that tab |
| SRC-4 | Meaning-based search | ⏳ | Needs embeddings (stage 2) |

### 2.4 Account and library (reader)

| ID | Feature | Status | Detail |
|---|---|---|---|
| ACC-1 | Sign up / sign in | ✅ | Email + password; Google when keys are set |
| ACC-2 | Account tab | ✅ | Signed out: sign in / create account; signed in: library summary, privacy setting, sign out |
| ACC-3 | Library | ✅ | Saved cases with note counts |
| ACC-4 | Notes | ✅ | Notes on a case or a paragraph; owner only |
| ACC-5 | Consent | ✅ | Notice with version; yes/no; changeable on Account; events only after yes |
| ACC-6 | Email verification | 🟡 | Sends through Resend once `RESEND_API_KEY` and a sending domain are set; until then the link is only logged |
| ACC-6b | Password reset | ✅ | `/forgot-password` → emailed link → `/reset-password`; one use, one hour, signs out other devices. Email needs the Resend key |
| ACC-7 | Export / delete my data | ✅ | Account → Your data: JSON download; delete with password + DELETE, cascades to saves, notes, consent, events |

### 2.5 Staff and content operations

| ID | Feature | Status | Detail |
|---|---|---|---|
| ADM-1 | Admin desk | ✅ | Worklist home instead of collection tiles; LexBrief wordmark and colours |
| ADM-2 | Review queue | ✅ | Briefs by status; open, edit, verify, publish |
| ADM-3 | Draft with AI | 🟡 | Button on a judgment; Claude drafts the brief and audio script; cost recorded in INR; daily cap. Needs an Anthropic key |
| ADM-4 | AI settings | ✅ | Drafting model and cap; translation and speech provider (none / Sarvam / self-hosted), encrypted keys; admin only |
| ADM-5 | Import a judgment | ✅ | `npm run import:sc -- <path>:<slug>` from AWS Open Data; opinions, numbered paragraphs, PDF pages, bench, sensitive-case flags; lands hidden |
| ADM-6 | Daily fetch | 🟡 | Job at 01:30 finds new judgments and imports them hidden; on with `ENABLE_DAILY_FETCH` |
| ADM-7 | Audio generation | 🟡 | Job turns a verified brief into audio per language; needs Sarvam key or a GPU model service |
| ADM-8 | Error reports | ✅ | List and handle reader reports |
| ADM-9 | Judge clean-up | ✅ | `npm run tidy:judges` fixes OCR'd bench names and removes unused judges |
| ADM-10 | Judge portraits | ✅ | Upload with required credit, licence and source |
| ADM-11 | Versions | ✅ | Every brief save is versioned (audit log) |

### 2.6 Content as of today

| | Count |
|---|---|
| Published judgments | 8 (Gopalan 1950, Golak Nath 1967, Maneka Gandhi 1978, Minerva Mills 1980, Bommai 1994, Puttaswamy 2017, plus test material) |
| Verified briefs | 0 (all "AI draft" or "Text only"; a reviewer needs to verify) |
| Audio briefs | 0 in production |
| Judges / topics / playlists | 47 / 7 / 3 |

---

## 3. Future features

### 3.1 Stage 1: launch

| ID | Feature | Priority | Depends on | Acceptance |
|---|---|---|---|---|
| L-1 | Production hosting | Must | Decisions D1–D3 · 🟡 built (`deploy/`, `deploy.yml`), not hosted | Site on its own domain over HTTPS; deploy from a tag; rollback in under 5 minutes |
| L-2 | Backups and restore | Must | L-1 · 🟡 nightly `pg_dump` container built | Nightly off-site backup; a restore tested monthly |
| L-3 | Monitoring | Must | L-1 · 🟡 errors to log/Sentry and job-failure emails built; uptime alerts at hosting | Error alerts (Sentry), uptime alerts, job-failure alerts to staff email |
| L-4 | Verified launch set | Must | Reviewer time | At least the 6 Constitution cases verified, with English audio |
| L-5 | Email | Must | Resend key + domain · 🟡 code done (verify + reset) | Verification emails arrive; password reset built and working |
| L-6 | Export and delete my data | Must | ✅ done | Reader downloads their notes and saves as a file; deleting the account removes them and their events |
| L-7 | Rate limits | Must | L-1 · 🟡 app limits done; Cloudflare rules at hosting | Sign-in, reports and APIs limited per IP; abuse blocked at Cloudflare |
| L-8 | Opinion authors | Should | ✅ importer + backfill; OCR-damaged names flagged for staff | "Wrote N opinions" correct on judge pages |
| L-9 | MP3 audio | Should | Audio job | Audio stored as MP3, a two-minute brief under 1.5 MB |
| L-10 | SEO basics | Should | ✅ done | Sitemap and robots.txt (published cases only), Open Graph images per case, structured data for judgments |
| L-11 | Staging site | Should | L-1 | Every release tried on staging first |

### 3.2 Stage 2: grow

| ID | Feature | Priority | Detail | Acceptance |
|---|---|---|---|---|
| G-1 | **Ask this case** | Must | Question about one judgment; answer only from its paragraphs, each claim citing `op. n, para m` links that open the paragraph sheet; labelled AI; daily limit per reader | Every citation in an answer exists in the case; "not in this judgment" when it isn't; p95 under 8 s |
| G-2 | Meaning-based search | Must | Hybrid of keyword and embedding search; Hindi or Tamil queries find English paragraphs | Relevant landmark case in the top 3 for a test set of 50 student queries |
| G-3 | Hindi and Tamil audio | Must | Translated script reviewed, then voiced | Reviewer approves the translation before audio is made |
| G-4 | Name masking | Must (before any sensitive case is published) | Victims and minors masked in sexual-offence and juvenile cases | No unmasked protected name in reader text, search or audio |
| G-5 | More Supreme Court cases | Must | Daily fetch on; reviewer workflow sized to the team | Target number of verified cases per month agreed (decision D6) |
| G-6 | High Courts | Should | One importer per court; court drawing per court | First High Court live with its own Courts page |
| G-7 | Hindi and Tamil interface | Should | Menus and labels translated; judgment text stays English | Language switch on every page |
| G-8 | Study progress | Should | "Continue listening", finished cases, per-playlist progress | Progress survives sign-out and another device |
| G-9 | Staff dashboards | Should | Daily readers, briefs viewed, audio listened, from consented events only | Numbers match the events table |
| G-10 | Revision aids | 💡 | Flashcards or short quizzes from Held / Ratio, reviewer-approved | Decision D7 |
| G-11 | Offline reading (PWA) | 💡 | Save a case and its audio for a commute without signal | Decision D8 |

### 3.3 Stage 3: scale and sustain

| ID | Feature | Priority | Detail |
|---|---|---|---|
| S-1 | College accounts | 💡 | A college buys seats; students sign in with college Google/Microsoft accounts; teacher sees class progress |
| S-2 | Paid plan | 💡 | Free reading stays; paid adds Ask, offline audio, unlimited notes. Payments through Razorpay (UPI, cards) |
| S-3 | Mobile apps | 💡 | Wrap the PWA (Capacitor) once G-11 proves the need |
| S-4 | Public API | 💡 | `/api/browse` with keys and quotas for partners |
| S-5 | Tribunals and other courts | 💡 | After High Courts |

---

## 4. Non-functional requirements

| Area | Now | Target |
|---|---|---|
| Availability | Not hosted | 99.5% monthly (stage 1), 99.9% (stage 3) |
| Speed | Pages render server-side; judgment page ~55 KB of data | p95 under 1.5 s on a 4G phone in India for reader pages; audio starts within 2 s |
| Accessibility | WCAG 2.1 AA in design (contrast, 44px targets, keyboard tabs) | Audited AA, tested with TalkBack and NVDA |
| Privacy | Consent, first-party events, owner-only library, export and delete | DPDP-ready: data in India, breach procedure |
| Security | Published-only access tested; encrypted AI keys; rate limits, CSP and security headers; production settings check | Plus WAF, dependency scanning, secret rotation |
| Cost control | INR daily cap on drafting | Caps on drafting, Ask, translation and speech; monthly budget alert |
| Quality | 117 integration + 25 browser + model-service tests in CI | Plus staging smoke tests and a monthly restore test |
| Content trust | AI draft vs Verified labels; source PDF linked | Plus reviewer name and date on each verified brief |

---

## 5. Current vs future, side by side

| Area | Now | Stage 1: launch | Stage 2: grow | Stage 3: scale |
|---|---|---|---|---|
| Who can use it | Local only | Public, Indian students | More courts, Hindi/Tamil UI | Colleges, partners |
| Hosting | Docker on a laptop | 1 VPS + managed Postgres + R2 + Cloudflare | Separate worker host, serverless GPU | 2+ app servers, read replica, Redis |
| Content | 8 judgments, SC only | 6+ verified Constitution cases | Daily SC flow, first High Court | High Courts, tribunals |
| Briefs | AI draft on request, reviewer verifies | Same, with key and budget | Same, at volume | Same |
| Audio | Built, none produced | English MP3 via Sarvam | Hindi + Tamil via GPU models | Same |
| Search | Keyword + citation | Same | Hybrid (keyword + meaning) | Dedicated engine if needed |
| AI Q&A | Placeholder | — | Ask this case, cited | — |
| Accounts | Email/Google, library, notes, consent | Plus password reset, export/delete | Study progress | College SSO, paid plan |
| Staff tools | Desk, queue, AI settings, import | Monitoring, alerts | Dashboards, masking review | — |
| Monthly running cost | ₹0 | about ₹3,500–15,000 + AI use | about ₹8,000–35,000 + AI use | grows with readers |

---

## 6. Decisions needed from you

| # | Decision | Options | Recommendation |
|---|---|---|---|
| D1 | Where to host the app | Hetzner (cheapest, Singapore) · DigitalOcean Bangalore · AWS Lightsail Mumbai | DigitalOcean Bangalore or Lightsail Mumbai: Indian region, simple |
| D2 | Database | AWS RDS Mumbai · DigitalOcean Managed Postgres Bangalore · Neon (ap-south-1) | Same provider as D1, to keep the network private |
| D3 | Domain name | e.g. lexbrief.in | Buy it now; set DNS on Cloudflare |
| D4 | Speech and translation at launch | Sarvam API · self-hosted on serverless GPU | Sarvam at launch; revisit after MILPaC results |
| D5 | Monthly AI budget | e.g. ₹2,000 / ₹5,000 / ₹10,000 | Start at ₹5,000 across drafting and audio |
| D6 | Reviewer capacity | Cases verified per month | Sets the pace of G-5 |
| D7 | Revision aids (G-10) | Build or not | After G-1 and G-2 |
| D8 | Offline reading (G-11) | Build or not | Yes, if early users commute without signal |
| D9 | Paid plan (S-2) | Free only · freemium · college licences | Decide after 3 months of launch data |

## 7. Suggested next steps

1. **Decide D1–D5** (hosting, database, domain, speech provider, AI budget).
2. **Stage 1 build**: done in code (worker, deploy workflow, backups, Sentry, rate limits, export/delete, reset email, SEO). Left: create the accounts (VPS, database, R2, Resend, Sentry, Cloudflare), fill `/opt/lexbrief/.env`, push the first tag.
3. **Content**: reviewer verifies the six Constitution cases; generate English audio.
4. **Soft launch** to a small group; watch errors, speed and cost for two weeks.
5. **Stage 2** in this order: embeddings and hybrid search (G-2) → Ask this case (G-1) → Hindi/Tamil audio (G-3) → name masking (G-4) before any sensitive case.
