/**
 * Parses the metadata record the AWS Open Data mirror keeps for each judgment
 * (the court website's result row, stored as raw HTML).
 */
export type ScMetadata = {
  title: string
  scrCitation: string | null
  neutralCitation: string | null
  coram: string[]
  headnote: string
  decisionDate: string | null
  caseNumber: string | null
  disposal: string | null
  benchSize: number | null
}

const decode = (s: string) =>
  s
    .replace(/&middot;/g, '·')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')

export function htmlToText(html: string): string {
  return decode(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

/** "JASTI CHELAMESWAR" -> "Jasti Chelameswar", "J.S. KHEHAR" -> "J.S. Khehar" */
export function titleCaseName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/(^|[\s.'(-])([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase())
    .replace(/\s+/g, ' ')
    .replace(/\bXxx\b/g, 'XXX') // masked names stay masked
    .replace(/\b(Of|And|The|In|For)\b/g, (w, _m, offset: number) => (offset === 0 ? w : w.toLowerCase()))
}

// Text that never belongs in a judge's name: the case title, a page header or a bracket
// the court's OCR ran into the Coram field ("... Bommai and Ors. V. Union of India", "88 Supreme Court Reports").
const JUNK_START = /\s(?:&|and)\s+(?:ors|anrs?)\b|\s(?:v|vs)\.?\s|\sversus\s|\s\d|\s?\[|\(/i
const NOT_A_NAME = /\b(?:versus|ors|anrs?|union|state|supreme|court|reports?|intervener|petitioner|respondent)\b|\d/i
const HONORIFIC = /^(?:sir|shri|shrl|sri|hon'?ble|justice|mr\.?)\s+/i
const JUDGE_SUFFIX = /[\s,]+(?:c\.\s?j\.?(?:i\.?)?|jj?\.)$/i

function tidyName(raw: string): string {
  return raw
    .replace(/[[\]()*]/g, ' ')
    .replace(/\s+\./g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(HONORIFIC, '')
    .replace(JUDGE_SUFFIX, '')
    .trim()
}

/**
 * Judge names from the Coram field. Old reports' metadata is OCR text: names run into
 * the case title or a page header, several names share one entry ("Yogeshwar Dayal and
 * B.P. Jeevan Reddy", "S. Ratnavel Pandian;a.M .. Ahmadi") and a name can be listed
 * twice. Returns each judge once, in the order listed.
 */
export function cleanCoram(entries: string[], caseTitle = ''): string[] {
  const titleWords = new Set(caseTitle.toLowerCase().split(/[\s.,]+/).filter((w) => w.length > 2))
  const names: string[] = []
  for (const entry of entries) {
    let text = entry.replace(/^[\s\d[\]().,]+/, '')
    const cut = JUNK_START.exec(text)
    if (cut) text = text.slice(0, cut.index)
    for (const part of text.split(/;|\s+and\s+|\s+&\s+/i)) {
      let words = tidyName(part).split(' ').filter(Boolean)
      if (cut) {
        // What is left of the case title ("Reddy Bommai", "Vaidyialingam Na Th") trails the name.
        while (words.length > 1 && (titleWords.has(words.at(-1)!.toLowerCase()) || /^[a-z]{1,2}$/i.test(words.at(-1)!))) words = words.slice(0, -1)
      }
      const name = titleCaseName(words.join(' '))
      if (name.length > 40 || NOT_A_NAME.test(name) || !/[a-z]{3,}/i.test(name.replace(/[^a-z\s]/gi, ' '))) continue
      names.push(name)
    }
  }
  return dedupeJudges(names)
}

const initials = (name: string) => (name.match(/\b[a-z]\./gi) ?? []).join('').toLowerCase()
const bareName = (name: string) => name.replace(/\b[a-z]\.\s?/gi, '').replace(/[^a-z\s]/gi, '').trim().toLowerCase()

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = cur
    }
  }
  return row[b.length]
}

/**
 * True when two names on the same bench are one judge spelt two ways ("Saiyid Fazl Ali" /
 * "Syed Fazl Ali", "M. Patanjali Sastri" / "L'Atanjali Sastri"). Different initials mean
 * different judges ("K. Ramaswamy", "V. Ramaswami").
 */
export function sameJudge(a: string, b: string): boolean {
  const [ia, ib] = [initials(a), initials(b)]
  if (ia && ib && ia !== ib) return false
  const [na, nb] = [bareName(a), bareName(b)]
  if (na.split(' ').at(-1) !== nb.split(' ').at(-1)) return false
  return 1 - editDistance(na, nb) / Math.max(na.length, nb.length) >= 0.75
}

/** One entry per judge, keeping the first position and the fuller spelling. */
export function dedupeJudges(names: string[]): string[] {
  const out: string[] = []
  for (const name of names) {
    const i = out.findIndex((n) => n.toLowerCase() === name.toLowerCase() || sameJudge(n, name))
    if (i === -1) out.push(name)
    else if (name.length > out[i].length) out[i] = name
  }
  return out
}

export function parseMetadata(rawHtml: string): ScMetadata {
  const text = htmlToText(rawHtml)
  // The useful part follows the long court disclaimer.
  const m = /([A-Z][A-Z0-9 .,'()&:-]+?)\s+versus\s+([A-Z][A-Z0-9 .,'()&:-]+?|\.)\s+-\s+(\[\d{4}\]\s*\d+\s*S\.C\.R\.\s*\d+)?\s*(\d{4}\s*INSC\s*\d+)?\s*Coram\s*:\s*(.+?)\s+(?=[A-Z][a-z])/.exec(
    text,
  )
  // "In re" matters have no respondent: the report prints "versus .".
  const petitioner = m ? titleCaseName(m[1]).replace(/,?\s*And Anr\.?$/i, '').replace(/^In Re\s*:?\s*/i, 'In re ') : ''
  const respondent = m && m[2] !== '.' ? titleCaseName(m[2]).replace(/\s*And Ors\.?$/i, '') : ''
  const title = respondent ? `${petitioner} v. ${respondent}` : petitioner
  const coram = m ? cleanCoram(m[5].split(','), title) : []

  const after = m ? text.slice(m.index + m[0].length) : text
  const headnote = (/^(.*?)\s+Decision Date\s*:/.exec(after)?.[1] ?? '').trim()
  const date = /Decision Date\s*:\s*(\d{2})-(\d{2})-(\d{4})/.exec(text)
  const caseNo = /Case No\s*:\s*(.+?)\s*\|/.exec(text)
  const disposal = /Disposal Nature\s*:\s*(.+?)\s*\|/.exec(text)
  const bench = /Bench\s*:\s*(\d+)\s*Judges?/.exec(text)

  return {
    title,
    scrCitation: m?.[3]?.replace(/\s+/g, ' ').trim() ?? null,
    neutralCitation: m?.[4]?.replace(/\s+/g, ' ').trim() ?? null,
    coram,
    headnote,
    decisionDate: date ? `${date[3]}-${date[2]}-${date[1]}` : null,
    caseNumber: caseNo ? caseNo[1].trim() : null,
    disposal: disposal ? disposal[1].trim() : null,
    benchSize: bench ? Number(bench[1]) : null,
  }
}
