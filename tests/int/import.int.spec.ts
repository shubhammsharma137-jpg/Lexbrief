import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { cleanCoram, dedupeJudges, parseMetadata, sameJudge, titleCaseName } from '@/lib/import/metadata'
import { cleanLines, paragraphPages, parseJudgmentText, splitOpinions, tidyOcr } from '@/lib/import/scr'
import { sensitiveSignals } from '@/lib/import/sensitive'

// Real OCR lines from [2017] 10 S.C.R. 569 (AWS Open Data mirror of SC judgments).
const excerpt = readFileSync('tests/fixtures/puttaswamy-scr-excerpt.txt', 'utf8')

describe('SCR parser on a multi-opinion judgment', () => {
  const opinions = splitOpinions(cleanLines(excerpt))

  it('finds each opinion and the order of the court, in order', () => {
    expect(opinions.map((o) => o.author)).toEqual(['Dr D. Y. Chandrachud, J', 'Sanjay Kishan Kaul, J', 'Order of the Court'])
    expect(opinions.map((o) => o.index)).toEqual([1, 2, 3])
  })

  it('restarts paragraph numbering in every opinion', () => {
    for (const o of opinions) expect(o.paragraphs.map((p) => p.number)).toEqual([1, 2])
  })

  it('reads an OCR "I." as paragraph 1', () => {
    expect(opinions[1].paragraphs[0].text).toMatch(/^I have had the benefit of reading/)
  })

  it('does not treat a quoted "1." inside an opinion as a new paragraph', () => {
    const texts = opinions[0].paragraphs.map((p) => p.text)
    expect(texts.some((t) => t.startsWith('Everyone has the right'))).toBe(false)
  })

  it('strips running heads, page numbers and margin letters', () => {
    const all = opinions.flatMap((o) => o.paragraphs.map((p) => p.text)).join('\n')
    expect(all).not.toMatch(/SUPREME COURT REPORTS|<<<PAGE|UNION OF INDIA \d{3}/)
    expect(opinions[1].paragraphs[0].text).not.toMatch(/erudite C opinions/)
  })

  it('keeps the operative order intact', () => {
    expect(opinions[2].paragraphs[1].text).toContain('The decision in M P Sharma which holds that the right to privacy is not protected by the Constitution stands over-ruled')
  })
})

describe('metadata', () => {
  const raw = `<p>disclaimer text</p> JUSTICE K S PUTTASWAMY (RETD.), AND ANR. versus UNION OF INDIA AND ORS. - [2017] 10 S.C.R. 569 2017 INSC 801 Coram : J.S. KHEHAR * , JASTI CHELAMESWAR * , D.Y. CHANDRACHUD, S. ABDUL NAZEER Constitution of India - Right to privacy Decision Date : 24-08-2017 | Case No : WRIT PETITION (CIVIL) No. 494/2012 | Disposal Nature : Reference answered | Bench : 9 Judges Flip view PDF`
  const m = parseMetadata(raw)

  it('reads citations, date, case number and bench', () => {
    expect(m.scrCitation).toBe('[2017] 10 S.C.R. 569')
    expect(m.neutralCitation).toBe('2017 INSC 801')
    expect(m.decisionDate).toBe('2017-08-24')
    expect(m.caseNumber).toBe('WRIT PETITION (CIVIL) No. 494/2012')
    expect(m.benchSize).toBe(9)
  })

  it('reads the coram as names', () => {
    expect(m.coram).toEqual(['J.S. Khehar', 'Jasti Chelameswar', 'D.Y. Chandrachud', 'S. Abdul Nazeer'])
  })

  it('builds a reporter-style title', () => {
    expect(m.title).toBe('Justice K S Puttaswamy (Retd.) v. Union of India')
  })

  it('title-cases names with initials', () => {
    expect(titleCaseName('ABHAY MANOHAR SAPRE')).toBe('Abhay Manohar Sapre')
  })
})

describe('OCR tidy and sensitive-case signals', () => {
  it('fixes common SCR OCR slips', () => {
    expect(tidyOcr('under A1t.21 and Part Ill')).toBe('under Art.21 and Part III')
  })

  it('flags sexual-offence and juvenile cases for masking review', () => {
    expect(sensitiveSignals('conviction under Section 376 IPC; the prosecutrix deposed')).toEqual(['Section 376 IPC', 'prosecutrix'])
    expect(sensitiveSignals('Right to privacy under Article 21')).toEqual([])
  })
})

describe('reports without paragraph numbers', () => {
  // Real OCR lines from A.K. Gopalan v. State of Madras, [1950] 1 S.C.R. 88.
  const r = parseJudgmentText(cleanLines(readFileSync('tests/fixtures/gopalan-scr-excerpt.txt', 'utf8')))

  it('falls back to LexBrief numbering', () => {
    expect(r.numberedBy).toBe('lexbrief')
  })

  it('starts opinions at inline "NAME J.-" heads, including the Chief Justice', () => {
    expect(r.opinions.map((o) => o.author)).toEqual(['Kania, CJ', 'Patanjali S11stri, J'])
    expect(r.opinions[0].paragraphs[0].text).toMatch(/^This is a pet1t1on by the applicant/)
  })

  it('numbers paragraphs from 1 in each opinion', () => {
    for (const o of r.opinions) expect(o.paragraphs[0].number).toBe(1)
  })
})

describe('parseMetadata: "In re" matters', () => {
  it('reads a title with no respondent and keeps masked names masked', () => {
    const html = `<button><font size='4'> <strong>IN RE: XXX, A JUDICIAL OFFICER IN THE DISTRICT JUDGE CADRE OF RAJASTHAN JUDICIAL SERVICES<span class='fst-italic'> versus </span>. </strong>- <span class='escrText'>[2026] 11 S.C.R. 285</span><span class='ncDisplay'>2026 INSC 1188</span></button></font><br><strong>Coram : SANDEEP MEHTA<sup>*</sup>, DEVENDRA KUMAR UPADHYAYA</strong><br> Issue for Consideration Issue arose as regards the Judicial Officer. <strong><span> Decision Date :</span><font color='green'> 02-11-2026</font></strong>`
    const m = parseMetadata(html)
    expect(m.title).toBe('In re XXX, A Judicial Officer in the District Judge Cadre of Rajasthan Judicial Services')
    expect(m.decisionDate).toBe('2026-11-02')
    expect(m.coram).toEqual(['Sandeep Mehta', 'Devendra Kumar Upadhyaya'])
    expect(m.neutralCitation).toBe('2026 INSC 1188')
  })
})

describe('paragraphPages', () => {
  const pages = [
    'SUPREME COURT REPORTS\nHeadnote text about privacy.',
    '12. The right to privacy is protected as an intrinsic part of\nthe right to life and personal liberty.\nD',
    'unde-\nniable. 13. Dignity cannot exist without privacy, and so on\nfor several lines of text in this paragraph.',
  ]

  it('finds the page each paragraph starts on, across hyphenated breaks', () => {
    const map = paragraphPages(pages, [
      { anchor: 'o1-p12', text: 'The right to privacy is protected as an intrinsic part of the right to life' },
      { anchor: 'o1-p13', text: 'Dignity cannot exist without privacy, and so on for several lines' },
    ])
    expect(map.get('o1-p12')).toBe(2)
    expect(map.get('o1-p13')).toBe(3)
  })

  it('gives an unfound paragraph the previous page', () => {
    const map = paragraphPages(pages, [
      { anchor: 'o1-p12', text: 'The right to privacy is protected as an intrinsic part of the right to life' },
      { anchor: 'o1-p14', text: 'Words that never appear in the report at all, anywhere' },
    ])
    expect(map.get('o1-p14')).toBe(2)
  })
})

describe('cleanCoram: OCR text in old reports (real strings from the court metadata)', () => {
  it('keeps the judge and drops the case title or page header that ran into the name', () => {
    expect(cleanCoram(['B.P. Jeevan Reddy Bommai and Ors. V. Union of India and Ors. March 11'], 'S.R. Bommai v. Union of India')).toEqual(['B.P. Jeevan Reddy'])
    expect(cleanCoram(['C.A. Vaidyialingam Na Th & Ors. V. Sta Te of Punjab & Anrs. (With'], 'I.C. Golak Nath v. State of Punjab')).toEqual(['C.A. Vaidyialingam'])
    expect(
      cleanCoram(['Sir Syed Fazl Ali 88 Supreme Court Reports [1950) A.K.Gopalan Ti. the State of Madras. Union of India : Intervener. [shrl Halulal Kania C.J.'], 'A.K. Gopalan v. State of Madras'),
    ).toEqual(['Syed Fazl Ali'])
  })

  it('splits entries that hold several judges and drops fragments that are not names', () => {
    expect(cleanCoram(['1994 [s. Ratnavel Pandian;a.M .. Ahmadi', 'Yogeshwar Dayal and B.P. Jeevan Reddy', 'J.T.]'])).toEqual([
      'S. Ratnavel Pandian',
      'A.M. Ahmadi',
      'Yogeshwar Dayal',
      'B.P. Jeevan Reddy',
    ])
  })

  it('lists each judge once, keeping the fuller spelling of an OCR variant', () => {
    const gopalan = ['Harilal Jekisundas Kania', 'M. Patanjali Sastri', 'Mehr Chand Mahajan', 'Bijan Kumar Mukherjea', 'Sudhi Ranjan Das', 'Syed Fazl Ali', 'Saiyid Fazl Ali', "L'Atanjali Sastri", 'Mehr Chand Mahajan']
    expect(dedupeJudges(gopalan)).toEqual(['Harilal Jekisundas Kania', 'M. Patanjali Sastri', 'Mehr Chand Mahajan', 'Bijan Kumar Mukherjea', 'Sudhi Ranjan Das', 'Saiyid Fazl Ali'])
  })

  it('does not merge different judges with similar surnames', () => {
    expect(sameJudge('K. Ramaswamy', 'V. Ramaswami')).toBe(false)
    expect(sameJudge('Kuldip Singh', 'Aparesh Kumar Singh')).toBe(false)
    expect(sameJudge('Y.V. Chandrachud', 'D.Y. Chandrachud')).toBe(false)
  })

  it('leaves clean modern names alone', () => {
    expect(cleanCoram(['J.S. KHEHAR*', ' JASTI CHELAMESWAR', 'S.A. BOBDE'])).toEqual(['J.S. Khehar', 'Jasti Chelameswar', 'S.A. Bobde'])
  })
})
