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
export function splitOpinions(lines: string[], startAfter = /judgments? and order of the court were delivered|judgment of the court was delivered/i): ParsedOpinion[] {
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
