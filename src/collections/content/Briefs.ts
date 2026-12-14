import type { CollectionConfig } from 'payload'

import { isAdmin, isStaff } from '../../access/staff'
import { anyone, briefRead, childOfJudgmentRead } from '../../access/content'
import { statusOptions } from '../../lib/content/status'

export const Briefs: CollectionConfig = {
  slug: 'briefs',
  admin: { useAsTitle: 'judgmentTitle', group: 'Cases', defaultColumns: ['judgmentTitle', 'status', 'updatedAt'] },
  access: { read: briefRead, create: isStaff, update: isStaff, delete: isAdmin },
  // Every save is kept: this is the audit log of edits the review asked for.
  versions: { maxPerDoc: 100 },
  fields: [
    { name: 'judgment', type: 'relationship', relationTo: 'judgments', required: true, unique: true },
    { name: 'judgmentTitle', type: 'text', admin: { readOnly: true, hidden: true } },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'ingested',
      options: statusOptions,
      admin: { position: 'sidebar' },
    },
    { name: 'summary', type: 'textarea' },
    { name: 'facts', type: 'textarea' },
    { name: 'issues', type: 'array', fields: [{ name: 'text', type: 'textarea', required: true }] },
    { name: 'holding', type: 'textarea' },
    {
      name: 'ratio',
      type: 'array',
      fields: [
        { name: 'text', type: 'textarea', required: true },
        { name: 'anchors', type: 'text', admin: { description: 'Supporting paragraphs, comma separated, e.g. "o1-p168, o1-p169"' } },
      ],
    },
    { name: 'obiter', type: 'array', fields: [{ name: 'text', type: 'textarea', required: true }, { name: 'anchors', type: 'text' }] },
    { name: 'audioScript', type: 'textarea', admin: { description: 'Two-minute script, read aloud by the audio brief' } },
    { name: 'reviewedBy', type: 'relationship', relationTo: 'staff', admin: { position: 'sidebar', readOnly: true } },
    { name: 'verifiedAt', type: 'date', admin: { position: 'sidebar', readOnly: true } },
    { name: 'draftModel', type: 'text', admin: { position: 'sidebar', readOnly: true } },
  ],
  hooks: {
    beforeChange: [
      async ({ data, req, originalDoc }) => {
        if (data.judgment) {
          const id = typeof data.judgment === 'object' ? data.judgment.id : data.judgment
          const j = await req.payload.findByID({ collection: 'judgments', id, depth: 0, req, overrideAccess: true })
          data.judgmentTitle = j.title
        }
        if (data.status === 'verified' && originalDoc?.status !== 'verified') {
          data.verifiedAt = new Date().toISOString()
          if (req.user && (req.user as { collection?: string }).collection === 'staff') data.reviewedBy = req.user.id
        }
        return data
      },
    ],
    afterChange: [
      // A verified brief gets its audio made in the background (queue "media"): only
      // reviewed text is ever read aloud. Editing the script of a verified brief
      // makes it again.
      async ({ doc, previousDoc, req, operation }) => {
        if (doc.status !== 'verified' || !doc.audioScript?.trim()) return doc
        const changed = operation === 'create' || previousDoc?.status !== 'verified' || previousDoc?.audioScript !== doc.audioScript
        if (changed && !req.context?.skipAudio) {
          await req.payload.jobs.queue({ task: 'generateAudio', queue: 'media', input: { briefId: doc.id }, req })
        }
        return doc
      },
    ],
  },
}

export const AudioBriefs: CollectionConfig = {
  slug: 'audio-briefs',
  admin: { useAsTitle: 'url', group: 'Cases', defaultColumns: ['judgment', 'language', 'durationSeconds', 'updatedAt'] },
  indexes: [{ fields: ['judgment', 'language'], unique: true }],
  access: { read: childOfJudgmentRead, create: isStaff, update: isStaff, delete: isAdmin },
  fields: [
    { name: 'judgment', type: 'relationship', relationTo: 'judgments', required: true, index: true },
    {
      name: 'language',
      type: 'select',
      required: true,
      defaultValue: 'en',
      options: [
        { label: 'English', value: 'en' },
        { label: 'Hindi', value: 'hi' },
        { label: 'Tamil', value: 'ta' },
      ],
    },
    { name: 'url', type: 'text', required: true },
    { name: 'scriptHash', type: 'text', admin: { readOnly: true, description: 'Fingerprint of the script and voice this audio was made from' } },
    { name: 'durationSeconds', type: 'number', required: true },
    { name: 'voice', type: 'text' },
    {
      name: 'sentences',
      type: 'json',
      admin: { description: '[{ "text": "...", "start": 0.0, "end": 3.2 }], one per sentence of the script' },
    },
  ],
}

export const ErrorReports: CollectionConfig = {
  slug: 'error-reports',
  admin: { useAsTitle: 'message', group: 'Review', defaultColumns: ['judgment', 'message', 'resolved', 'createdAt'] },
  access: { create: anyone, read: isStaff, update: isStaff, delete: isAdmin },
  fields: [
    { name: 'judgment', type: 'relationship', relationTo: 'judgments', required: true },
    { name: 'anchor', type: 'text', admin: { description: 'Paragraph or brief section the reader flagged' } },
    { name: 'message', type: 'textarea', required: true, maxLength: 2000 },
    { name: 'resolved', type: 'checkbox', defaultValue: false, access: { create: () => false } },
  ],
}
