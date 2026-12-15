---
# gstack: design-md-format=spec
name: LexBrief
description: A senior chambers' brief. Warm paper, oxblood ink for action, near-black for authority, sans-serif throughout, and green only where a human has checked.
colors:
  ground: "#F7F5F1"
  surface: "#FFFFFF"
  text: "#1B1414"
  text-body: "#3F3A3A"
  text-muted: "#625B59"
  primary: "#7D0F17"
  primary-hover: "#5E0B11"
  on-primary: "#FFFFFF"
  dark: "#140707"
  on-dark: "#F7F5F1"
  on-dark-muted: "#C9BFBC"
  verified: "#1D5A43"
  on-verified: "#FFFFFF"
  key-tint: "#F6E9E6"
  highlight: "#F4E3A1"
  link-visited: "#5A2A2E"
  error: "#A4161A"
  warning: "#7A5200"
  success: "#1D5A43"
  rule: "#E2DCD4"
  control: "#8A837E"
typography:
  display:
    fontFamily: Hind
    fontWeight: 600
    fontSize: 28px
    lineHeight: 1.15
  display-desktop:
    fontFamily: Hind
    fontWeight: 600
    fontSize: 40px
    lineHeight: 1.1
  heading:
    fontFamily: Hind
    fontWeight: 600
    fontSize: 20px
    lineHeight: 1.25
  body:
    fontFamily: Noto Sans
    fontWeight: 400
    fontSize: 17px
    lineHeight: 1.6
  body-indic:
    fontFamily: Noto Sans Devanagari, Noto Sans Tamil
    fontWeight: 400
    fontSize: 17px
    lineHeight: 1.75
  sidehead:
    fontFamily: Hind
    fontWeight: 600
    fontSize: 15px
    lineHeight: 1.3
  apparatus:
    fontFamily: Hind
    fontWeight: 400
    fontSize: 15px
    lineHeight: 1.45
    fontFeature: tnum
  eyebrow:
    fontFamily: Hind
    fontWeight: 600
    fontSize: 12px
    lineHeight: 1.3
    letterSpacing: 0.12em
    textTransform: uppercase
  label:
    fontFamily: Hind
    fontWeight: 500
    fontSize: 13px
    lineHeight: 1.3
    fontFeature: tnum
  ui:
    fontFamily: Hind
    fontWeight: 600
    fontSize: 14px
    lineHeight: 1
rounded:
  none: 0px
  sm: 2px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  3xl: 48px
  4xl: 72px
  gutter: 28px
  phone-margin: 20px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.none}"
    minHeight: 44px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    borderColor: "{colors.text}"
    textColor: "{colors.text}"
    rounded: "{rounded.none}"
  input:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.rule}"
    focusBorderColor: "{colors.control}"
    rounded: "{rounded.none}"
  panel:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.rule}"
    rounded: "{rounded.none}"
  topbar:
    backgroundColor: "{colors.dark}"
    textColor: "{colors.on-dark}"
  footer:
    backgroundColor: "{colors.dark}"
    textColor: "{colors.on-dark-muted}"
  stamp-verified:
    borderColor: "{colors.verified}"
    textColor: "{colors.verified}"
    borderWidth: 1.5px
    rounded: "{rounded.none}"
  stamp-draft:
    borderColor: "{colors.text-muted}"
    textColor: "{colors.text-muted}"
    borderStyle: dashed
  key-paragraph:
    backgroundColor: "{colors.key-tint}"
    barColor: "{colors.primary}"
    barWidth: 2px
  transcript-now:
    backgroundColor: "{colors.highlight}"
  bottom-bar:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.rule}"
    minHeight: 52px
  tab-selected:
    textColor: "{colors.text}"
    borderColor: "{colors.primary}"
  sheet:
    backgroundColor: "{colors.surface}"
    borderTopColor: "{colors.primary}"
  play-button:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.full}"
---

# LexBrief

## Overview

**Creative North Star:** a senior chambers' brief. The page is warm paper with white working panels, near-black type with real authority, and one deep oxblood that marks every action a student can take. The Indian law-report apparatus stays: the citation runs along the head, the bench is listed after "BEFORE:", and Held, Ratio and Obiter are side-heads.
**Product context:** a mobile-first study tool for 3rd-year Indian law students preparing for moots and exams, built on Supreme Court judgments.
**Mode per surface:** judgment page, track and library are Read. Home, search, Ask, sign-in and the bottom bar are Operate.
**Palette reference:** the Oathmere law-firm template (ThemeForest preview), taken from a screenshot the owner supplied on 2026-12-12: oxblood buttons, near-black top bar and footer, warm off-white ground, white form panels, grey body text. Only the colours are borrowed. Layout, imagery and copy are LexBrief's own.
**Decision log:** 2026-12-12, the owner replaced the serif typography with sans-serif only and replaced the blue-black and cool-paper palette with the oxblood palette above. This supersedes the earlier "no crimson, no cream" rule.
**Key characteristics:**
- On a phone, the first screen shows the running head, the case title, the stamp, Play and the holding. No chrome comes before the text.
- Hairlines and white panels on warm paper. No shadows, no gradients, no rounded cards.
- Sans-serif only: Hind for headings and apparatus, Noto Sans for reading text.
- Oxblood means "you can act here". Green means "a human checked this". Nothing else gets colour.
- The memorable thing is "I can trust this", so every decision is judged against that.

## Colors

**Strategy:** Restrained, two meanings.
- `{colors.primary}` (oxblood) is for actions and wayfinding: primary buttons, the play button, the selected-tab underline, the key-paragraph bar, the sheet's top rule, and the small uppercase eyebrow above a section heading.
- `{colors.verified}` (court-file green) is reserved for things a human has checked: the verification stamp and validated ¶ pinpoints in Ask answers. Never use it for decoration.
- `{colors.dark}` (warm near-black) fills the slim top bar and the footer, framing the paper like a case file.
- Type: headings in `{colors.text}`, reading text in `{colors.text-body}`, apparatus and captions in `{colors.text-muted}`.
- Links in reading text are underlined `{colors.text}` (1px, 3px offset); visited links use `{colors.link-visited}`. Navigation links are not underlined; their hover is `{colors.primary}`.
- `{colors.highlight}` is only for the sentence being spoken and for text selection. `{colors.key-tint}` sits behind key paragraphs. `{colors.rule}` is for hairlines and field borders at rest; focused fields use `{colors.control}`.
- **Light only.** Dark mode is deferred (D11).
- Measured contrast on `{colors.ground}`: text 16.7:1, body 10.3:1, muted 6.1:1, primary 9.9:1, verified 7.4:1, error 7.1:1, warning 6.4:1, control 3.4:1. White on primary 10.8:1. On `{colors.dark}`: on-dark 18.1:1, on-dark-muted 11.0:1. Text on key-tint 15.3:1; body on highlight 8.7:1.

## Typography

- **Sans-serif only.** No serif face is loaded anywhere.
- **Hind** (Indian Type Foundry; Latin and Devanagari; OFL) sets headings at 600, the running head, the BEFORE: line, side-heads, ¶ numbers, labels, buttons and navigation. Use tabular figures for dates, ¶ numbers, times and citations.
- **Noto Sans** (OFL) sets all reading text: briefs, judgment paragraphs, transcripts and Ask answers, at 17px / 1.6, about 68 characters per line on desktop. **Noto Sans Devanagari / Noto Sans Tamil** follow in the stack for Hindi and Tamil, at line-height 1.75.
- Load through `next/font/google` (self-hosted, `display: swap`). Latin subsets first; Indic families only on pages that use them.
- Scale: page title 28px on phones and 40px on desktop; section heading 20px; reading text 17px; side-heads and apparatus 15px; buttons 14px; labels 13px; eyebrow 12px. Nothing smaller than 12px, and reading text is never below 16px.
- **Eyebrow:** a short uppercase label in `{colors.primary}`, Hind 600, 12px, tracked 0.12em, above a section heading ("CONSTITUTIONAL LAW TRACK"). Use at most one per section, and never inside reading text.
- Italics only for case names inside sentences, as reporters set them.

## Layout

- **Top bar:** a 36px `{colors.dark}` strip with the court and source note on the left. Under it, a 64px white header: wordmark left, the scoped search (All / Cases / Courts / Judges / Playlists / Topics) from 768px up, and one oxblood "Sign in" button (Library when signed in).
- **Browse tabs** (decided 15 Dec 2026, replacing Home / Tracks in the header): a row under the header, hairline above, with All · Courts · Judges · Cases · Playlists · Topics · Account in Hind 600 14px, muted; the current tab in text colour with a 2px oxblood underline, like the judgment tabs. It is a `nav` of links with `aria-current`, not a tablist. On phones it scrolls sideways with a soft right edge and keeps the current tab in view. It does not stick, so the judgment page keeps its two sticky layers.
- **Filters:** a closed "Filter and sort" panel (white, 1px rule, no radius) under the page head; filters in use show above it as square chips (1px ink border) that remove themselves, plus "Clear all".
- **Icons** (decided 15 Dec 2026): LexBrief's own monoline set in `components/Icon.tsx`: 24px grid, 1.5px stroke, square ends and mitred corners to match the square UI, drawn in `currentColor`. Muted in the tab strip, oxblood on the current tab and on hover. Icons sit beside a word, never replace it. No gavels or scales: the court is a colonnade, the judge a figure with the two bands of court dress.
- **Judges:** every judge has a square tile, 40 / 48 / 64 / 112px. Without a portrait it shows the initials (first and last word, Hind 600) on white with a 1px rule and a 3px oxblood foot. With a portrait the photo fills the same square (`object-position: 50% 20%`), so mixed rows line up. A portrait needs a credit, a licence (public domain, CC0, CC BY or CC BY-SA, or permission) and a source link before it saves, and its credit shows under it on the judge's page. Court website photos are not licensed for reuse, so they are never used.
- **Courts:** a line drawing of the building in the icon style, symmetrical about its centre line (`components/CourtDrawing.tsx`): 200–240px wide centred above the court's page head, 96px in the courts list. Courts without their own drawing get a generic colonnaded front. Drawings, not photographs, keep the "no photographic heroes" rule.
- **Bench grid:** judges on court and judge pages sit in equal white cells (tile, name, one line of detail), two across on phones and four from 768px. A short last row is centred, so the grid stays symmetrical with any number of judges.
