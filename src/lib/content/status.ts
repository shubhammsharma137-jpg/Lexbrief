/**
 * Editorial workflow, defined once (eng review, red flag 8).
 * Payload select options and every label in the reader UI derive from this list.
 */
export const BRIEF_STATUSES = ['ingested', 'ai_draft', 'in_review', 'verified', 'flagged'] as const
export type BriefStatus = (typeof BRIEF_STATUSES)[number]

export const BRIEF_STATUS_LABELS: Record<BriefStatus, string> = {
  ingested: 'Ingested',
  ai_draft: 'AI draft',
  in_review: 'In review',
  verified: 'Verified',
  flagged: 'Flagged',
}

/** Brief statuses a reader may ever see, and only on a published judgment. */
export const READER_VISIBLE_STATUSES: readonly BriefStatus[] = ['ai_draft', 'verified']

export const statusOptions = BRIEF_STATUSES.map((value) => ({
  label: BRIEF_STATUS_LABELS[value],
  value,
}))

/** Whether a judgment is public. R1 (D3): hidden until a reviewer publishes it. */
export const VISIBILITIES = ['hidden', 'published'] as const
export type Visibility = (typeof VISIBILITIES)[number]

export const OPINION_KINDS = ['majority', 'concurring', 'dissenting', 'partly_dissenting', 'per_curiam'] as const
export type OpinionKind = (typeof OPINION_KINDS)[number]
