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
  const coram = m
    ? m[5]
        .split(',')
        .map((s) => s.replace(/\*/g, '').trim())
        .filter(Boolean)
        .map(titleCaseName)
    : []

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
