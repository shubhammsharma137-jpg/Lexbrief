import type { CollectionConfig } from 'payload'

import { isAdmin, isStaff } from '../access/staff'

/** One row per daily fetch: what was found, imported and failed. Staff read only. */
export const FetchRuns: CollectionConfig = {
  slug: 'fetch-runs',
  admin: { group: 'Review', useAsTitle: 'summary', defaultColumns: ['summary', 'startedAt', 'imported', 'failed'] },
  access: { read: isStaff, create: () => false, update: () => false, delete: isAdmin },
  timestamps: true,
  fields: [
    { name: 'summary', type: 'text', required: true },
    { name: 'startedAt', type: 'date', required: true, admin: { date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'finishedAt', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'found', type: 'number', defaultValue: 0, admin: { description: 'New on the mirror in the look-back window, not yet in LexBrief' } },
    { name: 'imported', type: 'number', defaultValue: 0 },
    { name: 'failed', type: 'number', defaultValue: 0 },
    { name: 'deferred', type: 'number', defaultValue: 0, admin: { description: 'Left for the next run because of the per-run limit' } },
    { name: 'log', type: 'textarea' },
  ],
}
