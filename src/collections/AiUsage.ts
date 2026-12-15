import type { CollectionConfig } from 'payload'

import { isAdmin, isStaff } from '../access/staff'

/**
 * One row per paid AI call (D5): what it was for, the model, the tokens and the cost.
 * The daily drafting cap adds up today's rows. Written by the server only.
 */
export const AiUsage: CollectionConfig = {
  slug: 'ai-usage',
  labels: { singular: 'AI usage', plural: 'AI usage' },
  admin: { group: 'Review', useAsTitle: 'label', defaultColumns: ['label', 'model', 'costInr', 'createdAt'] },
  access: { read: isStaff, create: () => false, update: () => false, delete: isAdmin },
  timestamps: true,
  fields: [
    { name: 'label', type: 'text', required: true },
    {
      name: 'kind',
      type: 'select',
      required: true,
      index: true,
      options: [
        { label: 'Brief draft', value: 'draft' },
        { label: 'Cap alert sent', value: 'capAlert' },
      ],
    },
    { name: 'day', type: 'text', required: true, index: true, admin: { description: 'India date, YYYY-MM-DD' } },
    { name: 'judgment', type: 'relationship', relationTo: 'judgments' },
    { name: 'model', type: 'text' },
    { name: 'inputTokens', type: 'number', defaultValue: 0 },
    { name: 'outputTokens', type: 'number', defaultValue: 0 },
    { name: 'cacheReadTokens', type: 'number', defaultValue: 0 },
    { name: 'costUsd', type: 'number', defaultValue: 0 },
    { name: 'costInr', type: 'number', defaultValue: 0 },
  ],
}
