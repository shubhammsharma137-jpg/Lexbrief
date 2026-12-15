import type { CollectionConfig, FieldAccess } from 'payload'

const staffField: FieldAccess = ({ req }) => (req.user as { collection?: string } | null)?.collection === 'staff'

import { isAdmin, isStaff } from '../../access/staff'
import { childOfJudgmentRead, judgmentRead } from '../../access/content'
import { OPINION_KINDS, VISIBILITIES } from '../../lib/content/status'

export const Judgments: CollectionConfig = {
  slug: 'judgments',
  admin: {
    useAsTitle: 'title',
    group: 'Cases',
    defaultColumns: ['title', 'decisionDate', 'visibility', 'sensitive'],
  },
  access: { read: judgmentRead, create: isStaff, update: isStaff, delete: isAdmin },
  fields: [
    { name: 'title', type: 'text', required: true, admin: { description: 'Short title, e.g. "K.S. Puttaswamy v. Union of India"' } },
    { name: 'fullTitle', type: 'text' },
    {
      name: 'citations',
      type: 'array',
      fields: [
        { name: 'text', type: 'text', required: true, admin: { description: 'e.g. "(2017) 10 SCC 1"' } },
        { name: 'reporter', type: 'select', required: true, options: ['SCC', 'AIR', 'SCR', 'neutral', 'other'] },
      ],
    },
    { name: 'caseNumber', type: 'text' },
    { name: 'court', type: 'relationship', relationTo: 'courts', required: true },
    { name: 'decisionDate', type: 'date', required: true, admin: { date: { pickerAppearance: 'dayOnly' } } },
    { name: 'bench', type: 'relationship', relationTo: 'judges', hasMany: true, admin: { description: 'In the order the report lists them' } },
    {
      name: 'presiding',
      type: 'relationship',
      relationTo: 'judges',
      admin: { description: 'The Chief Justice on this bench, if any (listed first as "CJI" in the BEFORE line)' },
    },
    { name: 'subjects', type: 'relationship', relationTo: 'subjects', hasMany: true },
    { name: 'statutes', type: 'relationship', relationTo: 'statutes', hasMany: true },
    { name: 'citedCases', type: 'relationship', relationTo: 'judgments', hasMany: true, admin: { description: 'Cases this judgment cites that are in the corpus' } },
    { name: 'sourceUrl', type: 'text', admin: { description: 'Original PDF (AWS Open Data mirror or sci.gov.in)' } },
    {
      name: 'visibility',
      type: 'select',
      required: true,
      defaultValue: 'hidden',
      options: VISIBILITIES.map((v) => ({ label: v === 'hidden' ? 'Hidden' : 'Published', value: v })),
      admin: { position: 'sidebar', description: 'Readers never see a hidden judgment, its brief, paragraphs or audio.' },
    },
    {
      name: 'sensitive',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar', description: 'Sexual offence or juvenile case: names must be masked before publishing.' },
    },
    { name: 'slug', type: 'text', required: true, unique: true, index: true, admin: { position: 'sidebar' } },
    {
      name: 'source',
      type: 'group',
      access: { read: staffField },
      admin: { description: 'Set by the importer. Readers never see this.' },
      fields: [
        { name: 'dataPath', type: 'text', admin: { description: 'AWS Open Data path, e.g. 2017_10_569_999' } },
        { name: 'headnote', type: 'textarea' },
        { name: 'importNotes', type: 'textarea', admin: { description: 'Paragraph-number gaps and sensitive-case signals for the reviewer to check' } },
        { name: 'importedAt', type: 'date' },
      ],
    },
    {
      // State of the last "Draft with AI" request (D10). Set by the server only.
      name: 'drafting',
      type: 'group',
      access: { read: staffField, create: () => false, update: () => false },
      admin: { position: 'sidebar', components: { Field: '/components/admin/DraftButton#DraftButton' } },
      fields: [
        {
          name: 'status',
          type: 'select',
          options: [
            { label: 'Queued', value: 'queued' },
            { label: 'Drafting', value: 'running' },
            { label: 'Done', value: 'done' },
            { label: 'Failed', value: 'failed' },
          ],
        },
        { name: 'requestedAt', type: 'date' },
        { name: 'message', type: 'text' },
      ],
    },
  ],
}

export const Opinions: CollectionConfig = {
  slug: 'opinions',
  admin: { useAsTitle: 'label', group: 'Cases' },
  access: { read: childOfJudgmentRead, create: isStaff, update: isStaff, delete: isAdmin },
  fields: [
    { name: 'judgment', type: 'relationship', relationTo: 'judgments', required: true, index: true },
    { name: 'index', type: 'number', required: true, min: 1, admin: { description: 'Order within the judgment, from 1' } },
    { name: 'kind', type: 'select', required: true, options: [...OPINION_KINDS] },
    { name: 'authors', type: 'relationship', relationTo: 'judges', hasMany: true },
    { name: 'label', type: 'text', required: true, admin: { description: 'e.g. "Chandrachud J. (for himself, Khehar CJI, Agrawal J., Nazeer J.)"' } },
  ],
}

export const Paragraphs: CollectionConfig = {
  slug: 'paragraphs',
  admin: { useAsTitle: 'anchor', group: 'Cases', defaultColumns: ['anchor', 'judgment', 'isKey'] },
  access: { read: childOfJudgmentRead, create: isStaff, update: isStaff, delete: isAdmin },
  indexes: [{ fields: ['judgment', 'anchor'], unique: true }],
  fields: [
    { name: 'judgment', type: 'relationship', relationTo: 'judgments', required: true, index: true },
    { name: 'opinionIndex', type: 'number', required: true, min: 1 },
    { name: 'number', type: 'number', required: true, min: 1 },
    { name: 'anchor', type: 'text', required: true, admin: { readOnly: true, description: 'Set from opinion index and number' } },
    { name: 'text', type: 'textarea', required: true },
    { name: 'isKey', type: 'checkbox', defaultValue: false },
    { name: 'page', type: 'number', min: 1, admin: { readOnly: true, description: 'Page of the court PDF where this paragraph starts. Set on import.' } },
  ],
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data && data.opinionIndex && data.number) data.anchor = `o${data.opinionIndex}-p${data.number}`
        return data
      },
    ],
  },
}
