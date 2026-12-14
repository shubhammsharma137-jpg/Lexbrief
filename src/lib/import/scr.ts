/**
 * Turns the OCR text of a Supreme Court Reports PDF into opinions and numbered
 * paragraphs (eng review T4, Section 2 findings 1 and 3).
 *
 * SCR pages carry a running head, a page number and margin letters A–H that the
 * OCR mixes into the text. Paragraph numbering restarts in every opinion, and
 * opinions quote other instruments whose clauses are also numbered "1.", so a
 * paragraph is only accepted when it continues the current opinion's sequence.
 */

export type ParsedParagraph = { number: number; text: string }
export type ParsedOpinion = { index: number; heading: string; author: string; paragraphs: ParsedParagraph[] }

const MARGIN = /^[A-HcC·•.,;:'"\-\s]{1,3}$/
const RUNNING_HEAD = /(SUPREME COURT REPORTS|S\.C\.R\.\s*$|v\.\s+UNION OF INDIA\s+\d+\s*$|^\s*\.?\s*\[[A-Z .,'-]+,\s*\.?\s*(CJI|J)\.?\s*\]\s*[-.]?\s*$|^\d{1,4}\s*[A-H]?\s*$)/
const PAGE_MARK = /^<<<PAGE (\d+)>>>$/

/** Removes page marks, running heads, page numbers and margin letters. */
export function cleanLines(raw: string): string[] {
  const out: string[] = []
  for (let line of raw.split(/\r?\n/)) {
    if (PAGE_MARK.test(line)) continue
    line = line.replace(/\s+/g, ' ').trim()
    if (!line || MARGIN.test(line) || RUNNING_HEAD.test(line)) continue
    // Margin letters stuck to the end ("... specific D") or start ("F Jagdish ...").
    line = line.replace(/\s+[A-H]$/, '').replace(/^[B-HcC]\s+(?=\S)/, '')
    if (line) out.push(line)
  }
  return out
}

const OPINION_HEAD = /^[.'\s]*(?:PER\s*)?((?:DR\.?\s*)?[A-Z][A-Z.' ]{3,}?)\s*,\s*\.?\s*(CJI|J)\b[\s.]*$/
const ORDER_HEAD = /^ORDER OF THE COURT$/
const PARA_START = /^[.\s]*(\d{1,3}|[Il])\s*\.\s+(\S.*)$/
// Footnotes print as "61 District Registrar ..." at the foot of a page.
const FOOTNOTE = /^\d{1,3}\s+[A-Z][a-z]/

/** Joins hyphenated line breaks and wrapped lines into one paragraph string. */
function joinLines(lines: string[]): string {
  let s = ''
  for (const l of lines) {
    if (!s) s = l
    else if (/[a-z]-$/.test(s) && /^[a-z]/.test(l)) s = s.slice(0, -1) + l
    else s += ' ' + l
  }
  return s.replace(/\s+([,.;:])/g, '$1').trim()
}

export function authorName(raw: string): string {
  return raw
    .replace(/^PER\s*/i, '')
    .replace(/^[A-H]\s+(?=[A-Z])/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/(^|[\s.'-])([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase())
    .replace(/^Dr\.?\s*/, 'Dr ')
}

/**
 * Splits the cleaned lines of the judgment body into opinions and paragraphs.
 * `startAfter` marks where the judgments begin (after the headnote and counsel list).
 */
export function splitOpinions(lines: string[], startAfter = /judge?ments? and order of the court were delivered|judge?ments? (?:of the court )?(?:was|were) delivered/i): ParsedOpinion[] {
  let i = lines.findIndex((l) => startAfter.test(l))
  i = i < 0 ? 0 : i + 1

  const opinions: ParsedOpinion[] = []
  let current: ParsedOpinion | null = null
  let buf: string[] = []
  let num = 0

  const flush = () => {
    if (current && num > 0 && buf.length) current.paragraphs.push({ number: num, text: joinLines(buf) })
    buf = []
  }

  for (; i < lines.length; i++) {
    const line = lines[i]
    const head = OPINION_HEAD.exec(line)
    const isOrder = ORDER_HEAD.test(line)
    if ((head && !line.includes('[')) || isOrder) {
      flush()
      current = {
        index: opinions.length + 1,
        heading: isOrder ? 'Order of the Court' : line.replace(/^[.'\s]+/, ''),
        author: isOrder ? 'Order of the Court' : `${authorName(head![1])}, ${head![2]}`,
        paragraphs: [],
      }
      opinions.push(current)
      num = 0
      continue
    }
    if (!current) continue

    const p = PARA_START.exec(line)
    if (p) {
      // OCR often reads a first "1." as "I." or "l.".
      const n = /^[Il]$/.test(p[1]) ? (num === 0 ? 1 : NaN) : Number(p[1])
      const expected = num + 1
      // Accept the next number, or a small skip where the OCR lost a paragraph start.
      if (n === expected || (num > 0 && n > expected && n <= expected + 2)) {
        flush()
        num = n
        buf = [p[2]]
        continue
      }
    }
    if (num > 0 && !FOOTNOTE.test(line)) buf.push(line)
  }
  flush()
  return opinions.filter((o) => o.paragraphs.length > 0)
}

/** OCR fixes that are safe everywhere in SCR text. */
export function tidyOcr(text: string): string {
  return text
    .replace(/\bA1t\.\s*/g, 'Art.')
    .replace(/\bAn\.(?=\d)/g, 'Art.')
    .replace(/\bPart lTl\b|\bPart Ill\b/g, 'Part III')
    .replace(/~/g, 'e')
    .replace(/\s+·\s+/g, ' ')
}

// Older reports: "KANIA C. J.-This is a petition ..." with the opinion head inline.
// The first token is capitalised; OCR can garble later ones ("KRISHNA lYE!~, J.").
const INLINE_HEAD = /^[.\s]*([A-Z][A-Za-z0-9~'.!]*(?:\s[A-Za-z][A-Za-z0-9~'.!]*){0,3}?)\s*,?\s*(C\.\s*J|J)\s*[.,]\s*[-—–]+\s*(\S.*)$/

/**
 * Fallback for judgments printed without paragraph numbers (most reports before the 1990s).
 * Opinions start at an inline "NAME J.-" head; a paragraph ends where a line closes a
 * sentence and is clearly shorter than a full line. Paragraphs are numbered by LexBrief,
 * and the importer tells the reviewer so.
 */
export function splitUnnumbered(lines: string[], startAfter = /judge?ments? (?:of the court )?(?:were|was) delivered|delivered the following judge?ment/i): ParsedOpinion[] {
  // The marker often wraps: "The following Judgments were / delivered."
  let i = lines.findIndex((l, k) => startAfter.test(`${l} ${lines[k + 1] ?? ''}`))
  i = i < 0 ? 0 : startAfter.test(lines[i]) ? i + 1 : i + 2
  const body = lines.slice(i)

  const lengths = body.map((l) => l.length).sort((a, b) => a - b)
  const full = lengths[Math.floor(lengths.length * 0.75)] ?? 60

  const opinions: ParsedOpinion[] = []
  let current: ParsedOpinion | null = null
  let buf: string[] = []

  const flush = () => {
    if (current && buf.length) current.paragraphs.push({ number: current.paragraphs.length + 1, text: joinLines(buf) })
    buf = []
  }

  for (let k = 0; k < body.length; k++) {
    const line = body[k]
    const head = INLINE_HEAD.exec(line) ?? CAPS_HEAD.exec(line)
    if (head && !/^Per\b/i.test(head[1]) && head[1].replace(/[^A-Za-z]/g, '').length >= 3) {
      flush()
      current = { index: opinions.length + 1, heading: `${head[1].trim()} ${head[2].replace(/\s+/g, '')}.`, author: `${authorName(head[1])}, ${head[2].replace(/[\s.]+/g, '') === 'CJ' ? 'CJ' : 'J'}`, paragraphs: [] }
      opinions.push(current)
      buf = [head[3]]
      continue
    }
    if (!current || FOOTNOTE_LINE.test(line)) continue
    buf.push(line)
    const next = body[k + 1]
    if (/[.:;"'”)]$/.test(line) && line.length < full * 0.8 && next && /^["'“(]?[A-Z0-9]/.test(next)) flush()
  }
  flush()
  return opinions.filter((o) => o.paragraphs.length > 0)
}

// Capitals-only head without a dash: "SAWANT, J. On behalf of ...", "BHAGWATI, J. (His Lordship's ...".
const CAPS_HEAD = /^[.\s]*([A-Z][A-Z.' ]{2,40}?)\s*,\s*(C\.\s*J|J)\s*\.\s+([A-Z(].*)$/

const FOOTNOTE_LINE = /^\(?\d{1,3}\)?\s+[A-Z][a-z]/

/** Numbered parse first; unnumbered fallback when the judgment has no paragraph numbers. */
export function parseJudgmentText(lines: string[]): { opinions: ParsedOpinion[]; numberedBy: 'court' | 'lexbrief' } {
  const numbered = splitOpinions(lines)
  const count = numbered.reduce((n, o) => n + o.paragraphs.length, 0)
  if (count >= 5) return { opinions: numbered, numberedBy: 'court' }
  const unnumbered = splitUnnumbered(lines)
  if (unnumbered.length > 0) return { opinions: unnumbered, numberedBy: 'lexbrief' }
  // No opinion heads found at all: keep the whole text as one part for the reviewer to split.
  const single = splitUnnumbered(['The judgment was delivered', 'JUDGMENT J.- ' + (lines.find(() => true) ?? ''), ...lines.slice(1)])
  return { opinions: single.map((o) => ({ ...o, heading: 'Judgment', author: 'Judgment (opinions not separated)' })), numberedBy: 'lexbrief' }
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/**
 * Finds the PDF page each paragraph starts on, so the reader can open the
 * court's PDF at that page. Pages and paragraphs are reduced to letters and
 * digits, then each paragraph's opening is searched for after the previous one;
 * a paragraph whose opening cannot be found takes the previous paragraph's page.
 */
export function paragraphPages(pageTexts: string[], paragraphs: { anchor: string; text: string }[]): Map<string, number> {
  let all = ''
  const starts: number[] = []
  for (const t of pageTexts) {
    starts.push(all.length)
    all += squash(cleanLines(t).join(' '))
  }
  const pageAt = (i: number) => {
    let p = 0
    while (p + 1 < starts.length && starts[p + 1] <= i) p++
    return p + 1
  }
  const out = new Map<string, number>()
  let cursor = 0
  let last = 1
  for (const para of paragraphs) {
    const body = squash(para.text)
    let at = -1
    for (const len of [40, 20]) {
      if (body.length < len / 2) continue
      at = all.indexOf(body.slice(0, len), cursor)
      if (at >= 0) break
    }
    if (at >= 0) {
      cursor = at + 1
      last = pageAt(at)
    }
    out.set(para.anchor, last)
  }
  return out
}
