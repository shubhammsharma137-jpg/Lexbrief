import { describe, expect, it } from 'vitest'

import { paragraphAnchor, paragraphLabel, parseParagraphAnchor } from '@/lib/content/paragraphs'

describe('paragraph anchors', () => {
  it('keeps opinions apart when numbering restarts', () => {
    expect(paragraphAnchor({ opinionIndex: 1, number: 14 })).toBe('o1-p14')
    expect(paragraphAnchor({ opinionIndex: 3, number: 14 })).toBe('o3-p14')
  })

  it('round-trips', () => {
    expect(parseParagraphAnchor('o2-p168')).toEqual({ opinionIndex: 2, number: 168 })
  })

  it('rejects malformed anchors', () => {
    for (const bad of ['p14', 'o0-p1', 'o1-p0', 'o1-p1x', '', 'o-1-p2']) expect(parseParagraphAnchor(bad)).toBeNull()
    expect(() => paragraphAnchor({ opinionIndex: 0, number: 1 })).toThrow()
  })

  it('labels with the opinion only when there are several', () => {
    expect(paragraphLabel({ opinionIndex: 1, number: 9 }, 1)).toBe('para 9')
    expect(paragraphLabel({ opinionIndex: 2, number: 9 }, 6)).toBe('op. 2, para 9')
  })
})
