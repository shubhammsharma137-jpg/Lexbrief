/**
 * Splits an audio script into sentences without breaking on the abbreviations
 * legal English is full of ("v.", "J.", "Art.", "M.P. Sharma", "(2017) 10 SCC 1").
 */
const ABBREV = /(?:\b(?:v|vs|J|JJ|CJI|Art|Arts|No|Nos|Ltd|Co|Dr|Mr|Mrs|Ms|Sh|Smt|St|para|paras|op|cl|sec|s|ss|i\.e|e\.g|etc|viz|cf|Govt|Hon'ble)|\b[A-Z])\.$/

export function splitSentences(script: string): string[] {
  const words = script.replace(/\s+/g, ' ').trim().split(' ')
  const out: string[] = []
  let cur: string[] = []
  for (const w of words) {
    if (!w) continue
    cur.push(w)
    const ends = /[.!?।]["')\]]*$/.test(w) && !ABBREV.test(w.replace(/["')\]]+$/, ''))
    if (ends) {
      out.push(cur.join(' '))
      cur = []
    }
  }
  if (cur.length) out.push(cur.join(' '))
  return out
}
