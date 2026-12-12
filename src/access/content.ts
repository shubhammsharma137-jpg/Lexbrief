import type { Access, Where } from 'payload'

import { READER_VISIBLE_STATUSES } from '../lib/content/status'

const isStaffReq = (req: Parameters<Access>[0]['req']) =>
  Boolean(req.user && (req.user as { collection?: string }).collection === 'staff')

/**
 * Published-only rule for every reader-facing read (R1/D3).
 * `path` is where the owning judgment's visibility lives on this collection.
 */
export const publishedOnly =
  (path: string, extra?: Where): Access =>
  ({ req }) => {
    if (isStaffReq(req)) return true
    const rule: Where = { [path]: { equals: 'published' } }
    return extra ? { and: [rule, extra] } : rule
  }

export const judgmentRead = publishedOnly('visibility')
export const childOfJudgmentRead = publishedOnly('judgment.visibility')
export const briefRead = publishedOnly('judgment.visibility', {
  status: { in: [...READER_VISIBLE_STATUSES] },
})

/** Reference data (courts, judges, subjects, statutes, tracks) is public. */
export const anyone: Access = () => true
