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
- **Phone (<640px):** single column, 20px margins, ¶ numbers in a 28px hanging gutter. At most two sticky layers: the tab strip and the bottom bar (Save · Note · Cite · Share, which takes in the mini-player while audio plays).
- **Tablet (640–1023px):** one 62ch column with ¶ numbers in the left margin.
- **Desktop (≥1024px):** a 68ch reading column plus a 280px right column (actions, then Ask), separated by a hairline. The player docks under the case header.
- **Page heads:** a centred eyebrow, title and one-line standfirst on `{colors.ground}`, with 72px above on desktop. No photographic heroes.
- **Panels:** forms, the cite sheet and the Ask box sit in white `{colors.surface}` panels with a 1px `{colors.rule}` border and no radius.
- **Footer:** `{colors.dark}`, wordmark, one line on what LexBrief is, the "research aid, not legal advice" disclaimer, and links (Privacy, Report an error, Sources).
- Rhythm: 24px between brief sections, each opened by a hairline and a side-head. The track page is a casebook contents list: rows at least 64px tall, separated by hairlines.

## Elevation & Depth

None. Depth comes from the paper/white contrast, hairlines, and the dark frame at top and bottom. No box shadows and no glows.

## Shapes

Square. Buttons, fields, panels, stamps and sheets use `{rounded.none}`. Only the play button is round (`{rounded.full}`).

## Components

- **Running head:** primary citation (left, text) and court (right, muted), Hind 13px, hairline below.
- **BEFORE line:** "BEFORE:" in Hind 600, then the judges as the reporter lists them (CJI first, ending "JJ."), then the decision date. On phones it collapses to "Nine-judge bench ▸", a button with `aria-expanded`.
- **Side-heads:** Held / Ratio / Obiter / Facts / Issues in Hind 600 15px, sentence case, above a hairline.
- **Verification stamp:** a 1.5px `{colors.verified}` ruled box with a small solid square and "Verified by Adv. <name> · <date>" (name only with written consent; otherwise "Verified by a legal reviewer"). The draft variant is a dashed muted box reading "AI draft · not yet reviewed". Not interactive.
- **Key-paragraph mark:** `{colors.key-tint}` background, a 2px `{colors.primary}` bar 8px left of the text, ¶ number in oxblood 600. Same everywhere it appears.
- **Player:** a 48px oxblood play button, tabular time, a 2px progress line, ±10s skip, speed select (1x–2x).
- **Transcript:** current sentence washed in `{colors.highlight}`; follows the audio until the reader scrolls, then "Back to now". Tapping a sentence seeks to it.
- **Tabs:** Brief · Judgment · Cited · Ask in Hind 600 14px. Selected: text colour plus a 2px oxblood underline. ARIA tablist with arrow keys.
- **Buttons:** primary is solid oxblood with white uppercase-free label; secondary is a 1px ink outline; quiet is an underlined text button. All at least 44px tall. Focus-visible draws a 2px `{colors.primary}` outline at 2px offset; disabled is 45% opacity.
- **Fields:** visible label above in Hind 600 13px (never a placeholder as label), white fill, `{colors.rule}` border, 16px text, `{colors.control}` border on focus. Errors show an `{colors.error}` border and hint.
- **Alerts:** a 2px top rule in the state colour on `{colors.surface}`.
- **Casebook row:** number (tabular, muted), short title (Hind 600 18px), audio length on the right, and citation plus one-line holding beneath (Noto Sans 15px, muted).

## Do's and Don'ts

- Do: keep colour to two meanings: oxblood for action, green for human-checked.
- Do: put the case text and Play before any tool on a phone; keep sticky layers to two.
- Do: theme ::selection, the caret, focus rings and underlines from these tokens.
- Do: use real case text in every screen, test and story. No lorem ipsum, no invented cases.
- Do: keep every touch target at least 44×44px.
- Don't: load a serif face, use photographic heroes, stock imagery of gavels or scales, gradients, shadows or rounded cards.
- Don't: colour-code brief sections. Sections are told apart by side-heads.
- Don't: copy the reference template's layout, imagery or text. Only its colours are used.
