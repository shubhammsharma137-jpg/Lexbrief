/**
 * One paragraph-anchor scheme for brief jump links, Ask citations, highlights,
 * notes and citation copy (eng review, Section 2 finding 1).
 *
 * Supreme Court judgments often hold several opinions whose numbering restarts,
 * so an anchor is opinion index + paragraph number: "o2-p14".
 */
export type ParagraphRef = { opinionIndex: number; number: number }

const ANCHOR = /^o(\d+)-p(\d+)$/

export function paragraphAnchor({ opinionIndex, number }: ParagraphRef): string {
  if (!Number.isInteger(opinionIndex) || opinionIndex < 1) throw new Error(`bad opinion index ${opinionIndex}`)
  if (!Number.isInteger(number) || number < 1) throw new Error(`bad paragraph number ${number}`)
  return `o${opinionIndex}-p${number}`
}

export function parseParagraphAnchor(anchor: string): ParagraphRef | null {
  const m = ANCHOR.exec(anchor)
  if (!m) return null
  const ref = { opinionIndex: Number(m[1]), number: Number(m[2]) }
  return ref.opinionIndex >= 1 && ref.number >= 1 ? ref : null
}

/** Human form used in the reader and in Ask answers: "para 14" or "op. 2, para 14". */
export function paragraphLabel(ref: ParagraphRef, opinionCount: number): string {
  return opinionCount > 1 ? `op. ${ref.opinionIndex}, para ${ref.number}` : `para ${ref.number}`
}

/** Link to the court's PDF, opened at a page when one is known. Only https sources. */
export function pdfLink(url: string | null | undefined, page?: number | null): string | null {
  if (!url || !/^https:\/\//.test(url)) return null
  return page ? `${url}#page=${page}` : url
}
