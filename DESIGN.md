---
# gstack: design-md-format=spec
name: LexBrief
description: A certified copy on cool bond paper. Indian law-report apparatus, blue-black ink, and green only where a human has checked.
colors:
  ground: "#F2F4F1"
  surface: "#FAFBF9"
  text: "#15203A"
  text-muted: "#4B5467"
  verified: "#1D5A43"
  on-verified: "#FFFFFF"
  key-tint: "#E2EBE4"
  highlight: "#E6EE8C"
  link-visited: "#5A4A2E"
  error: "#9A2B1E"
  warning: "#7A5200"
  success: "#1D5A43"
  rule: "#B9C2BC"
  control: "#7E8983"
  primary: "#15203A"
  on-primary: "#F2F4F1"
  primary-hover: "#26314B"
typography:
  display:
    fontFamily: Literata
    fontWeight: 600
    fontSize: 26px
    lineHeight: 1.2
    fontVariation: "opsz 36"
  display-desktop:
    fontFamily: Literata
    fontWeight: 600
    fontSize: 32px
    lineHeight: 1.15
    fontVariation: "opsz 48"
  body:
    fontFamily: Literata
    fontWeight: 400
    fontSize: 18px
    lineHeight: 1.55
    fontFeature: onum
  body-indic:
    fontFamily: Noto Serif Devanagari, Noto Serif Tamil
    fontWeight: 400
    fontSize: 18px
    lineHeight: 1.7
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
  label:
    fontFamily: Hind
    fontWeight: 500
    fontSize: 13px
    lineHeight: 1.3
    fontFeature: tnum
  ui:
    fontFamily: Hind, Hind Madurai
    fontWeight: 500
    fontSize: 15px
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
  gutter: 28px
  phone-margin: 20px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
    minHeight: 44px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    borderColor: "{colors.text}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
  input:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.control}"
    rounded: "{rounded.none}"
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
    barColor: "{colors.verified}"
    barWidth: 2px
  transcript-now:
    backgroundColor: "{colors.highlight}"
  bottom-bar:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.rule}"
    minHeight: 52px
  tab-selected:
    textColor: "{colors.text}"
    borderColor: "{colors.text}"
  sheet:
    backgroundColor: "{colors.surface}"
    borderTopColor: "{colors.text}"
  play-button:
    backgroundColor: "{colors.text}"
    textColor: "{colors.ground}"
    rounded: "{rounded.full}"
---

# LexBrief

## Overview

**Creative North Star:** a certified copy. LexBrief reads like an Indian law report on cool bond paper: the citation runs along the head, the bench is listed after "BEFORE:", and Held, Ratio and Obiter are set as side-heads. The one colour on the page appears only where a person has checked something.
**Product context:** a mobile-first study tool for 3rd-year Indian law students preparing for moots and exams, built on Supreme Court judgments. Comparable products are Indian Kanoon, SCC Online, Manupatra and LiveLaw. All of them put tool chrome before the text on phones and use blue or red branding.
**Mode per surface:** judgment page, track and library are Read. Search, Ask, sign-in and the bottom bar are Operate inside a Read page. There are no Persuade surfaces in the first release (no landing page).
**Reference sites:** https://indiankanoon.org/doc/91938676/, https://www.livelaw.in, https://www.scconline.com (seen 2026-12-12).
**Key characteristics:**
- On a phone, the first screen shows the running head, the case title, the stamp, Play and the holding. No chrome comes before the text.
- Rules and hairlines instead of boxes and cards. No shadows.
- A serif for reading and an Indian-foundry sans for the apparatus.
- Green is rare, and it always means "a human checked this".
- The memorable thing is "I can trust this", so every decision is judged against that.

## Colors

**Strategy:** Restrained. `{colors.text}` (blue-black, like fountain-pen ink) carries all text, links and primary buttons. `{colors.verified}` (court-file green) is reserved for things a human has checked: the verification stamp, the key-paragraph mark and bar, and validated ¶ pinpoints in Ask answers. Never use it for links, decoration or generic success styling outside those meanings.
**Light or dark:** light. Students read on trains in daylight and at desks in the evening. Dark mode is deferred until after 29 January 2027 (D11). When it comes, keep the meaning of green and set the grounds from blue-black, not pure black.
Links are underlined ink (`{colors.text}`, 1px underline, 3px offset). Visited links use `{colors.link-visited}`. `{colors.highlight}` (a highlighter yellow-green) is only for the sentence being spoken and for text selection. `{colors.key-tint}` sits behind key paragraphs. `{colors.rule}` is for hairlines only; field borders use `{colors.control}` (3.3:1). Measured contrast on `{colors.ground}`: text 14.6:1, muted 6.9:1, verified 7.3:1, error 6.9:1, warning 6.3:1; text on highlight 13.1:1, text on key-tint 13.7:1.

## Typography

- **Literata** (Google Fonts, variable with weight and optical size; OFL) sets case titles at 600 and all reading text (briefs, judgments, transcripts, Ask answers) at 400. Use old-style figures in running text. Titles stay upright; italics are only for case names inside sentences, as reporters set them.
- **Hind** (Indian Type Foundry; Latin and Devanagari) sets the running head, the BEFORE: line, side-heads, ¶ numbers, labels and every control. **Hind Madurai** covers Tamil. Use tabular lining figures for dates, ¶ numbers, times and citations.
- **Noto Serif Devanagari / Noto Serif Tamil** come later in the reading-font stack for Hindi and Tamil text, at line-height 1.7.
- Load everything from Google Fonts css2 with `display=swap` and preconnect. Subset Latin first; load the Indic families only on pages that use them.
- Scale: title 26px on phones and 32px on desktop; reading text 18px; side-heads and apparatus 15px; labels 13px. Nothing is smaller than 13px, and reading text is never below 16px.
- No small caps, except for masked-name role labels ("the prosecutrix"). No tracked uppercase labels and no kicker above headings.

## Layout

- **Phone (<640px):** single column, 20px side margins, ¶ numbers in a 28px hanging gutter, about 38–42 characters per line. At most two sticky layers: the tab strip at the top and the bottom bar (Save · Note · Cite · Share, which takes in the mini-player while audio plays).
- **Tablet (640–1023px):** one 62ch column with ¶ numbers in the left margin. The bottom bar stays.
- **Desktop (≥1024px):** a 68ch reading column plus a 260px right margin column (actions, then Ask), separated by a hairline. The player docks under the header.
- Rhythm: 24px between brief sections, each opened by a hairline and a side-head. A heading has more space above it than below. The track page is a casebook contents list: rows at least 56px tall, separated by hairlines, under a 1px ink rule.

## Elevation & Depth

None. Depth comes from hairlines (`{colors.rule}`), a 2px ink top rule on sheets, and the `{colors.surface}` tint for the bottom bar and sheets. No box shadows and no glows.

## Shapes

Mostly square. Buttons use `{rounded.sm}` (2px). Fields, stamps, sheets and key-paragraph blocks use `{rounded.none}`. Only the play button is round (`{rounded.full}`). Nothing pill-shaped other than the play button.

## Components

- **Running head:** primary citation (left, ink) and court (right, muted), Hind 13px, with a hairline below.
- **BEFORE line:** "BEFORE:" in Hind 600, then judges as the reporter lists them (CJI first, ending "JJ."), then the decision date. On phones it collapses to "Nine-judge bench ▸", a button with `aria-expanded`.
- **Side-heads:** Held / Ratio / Obiter / Facts / Issue in Hind 600 15px, sentence case, above a hairline-opened section.
- **Verification stamp:** a 1.5px `{colors.verified}` ruled box with a small solid square and the text "Verified by Adv. <name> · <date>". The name appears only with the reviewer's written consent; otherwise "Verified by a legal reviewer". The draft variant is a dashed muted box reading "AI draft · not yet reviewed". The stamp is not interactive and never looks like a link.
- **Key-paragraph mark:** `{colors.key-tint}` background, a 2px `{colors.verified}` bar 8px left of the text, and the ¶ number in green 600. It is the same in the brief, judgment, transcript, Ask and track.
- **Player:** a 48px ink play button, label with tabular time, a 2px progress line, and a speed select (1x–2x). The buffering state is a thin ring around the play button. In the merged bottom bar it shrinks to 36px with time and speed.
- **Transcript:** the current sentence has a `{colors.highlight}` wash. The page follows the audio until the reader scrolls by hand, then shows "Back to now". Tapping a sentence seeks to it. The highlight is never announced (no aria-live).
- **Tabs:** Brief · Judgment · Cited · Ask in Hind 500 15px. The selected tab has ink text and a 2px ink underline; the others are muted. Implemented as an ARIA tablist with arrow keys.
- **Bottom sheet:** `{colors.surface}`, 2px ink top rule, title in Hind 600. Used for Cite, signed-out sign-in and Report an error.
- **Buttons:** primary is solid ink, secondary is outlined ink, quiet is an underlined text button. All are at least 44px tall. Hover darkens to `{colors.primary-hover}`; focus-visible draws a 2px `{colors.verified}` outline at 2px offset; disabled is 45% opacity with a not-allowed cursor.
- **Fields:** a visible label above (never a placeholder used as the label), `{colors.surface}` fill, `{colors.control}` border, 16px text. Errors show an `{colors.error}` border and hint text.
- **Alerts:** a 2px top rule in the state colour on `{colors.surface}`, with the message in ink.
- **Ask answer:** serif paragraphs, each with its validated pinpoint ("Held iii", "¶ 297") in green in a 64px left margin. The dropped-points line ("1 point left out: no supporting paragraph found.") is muted, below a hairline.
- **Casebook row:** number (tabular, muted), short title (Literata 600 17px), audio length on the right, and a citation plus one-line holding beneath (Literata 15px, muted). A green ✓ appears once the case is finished.

## Do's and Don'ts

- Do: use green only for human-checked things (the stamp, verified key paragraphs, validated pinpoints).
- Do: put the case text and Play before any tool on a phone, and keep sticky layers to two.
- Do: theme ::selection, the caret, focus rings, underlines and scrollbars from these tokens.
- Do: use real case text in every mockup, test and story. No lorem ipsum and no invented cases.
- Do: keep every touch target at least 44×44px.
- Don't: colour-code brief sections (Facts yellow, Issues red) the way Indian Kanoon does. Sections are told apart by side-heads, not colour.
- Don't: use brand red or crimson (taken by SCC Online and LiveLaw), cream grounds, terracotta, purple or gradients.
- Don't: use cards, nested boxes, shadows, pill badges, chat bubbles or icon tiles. The only icons are play and pause.
- Don't: use tracked uppercase kickers, numbered section labels or italic display titles.
- Don't: put the stamp in link styling or make it clickable.

## Motion

- **Approach:** minimal-functional.
- **Easing:** ease-out `cubic-bezier(0.16, 1, 0.3, 1)`. Never ease-in.
- **Duration:** transcript sentence tint 150ms. Paragraph-jump tint holds for 1.2s and fades over 250ms. Bottom sheets open in 250ms.
- **The one authored moment:** the highlighter moving sentence by sentence through the transcript while the brief plays.
- No entrance animations, hover zooms or skeleton shimmer. `prefers-reduced-motion` removes the transitions but keeps the tints.

## Decisions Log
| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-12-12 | Initial design system created | Created by /design-consultation from the LexBrief design plan (DD1–DD21), research on Indian Kanoon, LiveLaw and SCC Online, and an independent second proposal |
| 2026-12-12 | Green means human-checked; links are underlined ink | Turns "I can trust this" into something visible; the idea came from the independent proposal |
| 2026-12-12 | Literata + Hind/Hind Madurai + Noto Serif Indic | A screen-reading serif, an Indian-foundry sans for the apparatus, and coverage for the Hindi and Tamil roadmap; Source Serif and Newsreader were dropped as category defaults |
| 2026-12-12 | Blue-black ink and highlighter transcript wash | Fountain-pen ink and a student's highlighter instead of brand tints; the brand reds are already used by SCC Online and LiveLaw |
