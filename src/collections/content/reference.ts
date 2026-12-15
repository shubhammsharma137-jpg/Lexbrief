import type { CollectionConfig } from 'payload'

import { isAdmin, isStaff } from '../../access/staff'
import { anyone } from '../../access/content'

const slugField = {
  name: 'slug',
  type: 'text' as const,
  required: true,
  unique: true,
  index: true,
  admin: { position: 'sidebar' as const },
}

const staffWrite = { read: anyone, create: isStaff, update: isStaff, delete: isAdmin }

export const Courts: CollectionConfig = {
  slug: 'courts',
  admin: { useAsTitle: 'name', group: 'Reference' },
  access: staffWrite,
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'shortName', type: 'text', required: true },
    slugField,
  ],
}

export const Judges: CollectionConfig = {
  slug: 'judges',
  admin: { useAsTitle: 'name', group: 'Reference' },
  access: staffWrite,
  fields: [
    { name: 'name', type: 'text', required: true, admin: { description: 'As printed in the bench line, e.g. "J.S. Khehar"' } },
    { name: 'court', type: 'relationship', relationTo: 'courts' },
    slugField,
    {
      type: 'collapsible',
      label: 'Portrait',
      admin: {
        initCollapsed: true,
        description:
          'Optional. Readers see the judge\'s initials until a portrait is added. Use only a photo you may republish (for example a Wikimedia Commons file under CC BY or CC BY-SA, or public domain); court website photos are not licensed for reuse.',
      },
      fields: [
        { name: 'portrait', type: 'upload', relationTo: 'media' },
        {
          name: 'portraitCredit',
          type: 'text',
          admin: { description: 'Shown under the photo, e.g. "Photo: Jane Doe"' },
          validate: (v: unknown, { siblingData }: { siblingData: Record<string, unknown> }) =>
            !siblingData?.portrait || (typeof v === 'string' && v.trim().length > 0) || 'A portrait needs a credit.',
        },
        {
          name: 'portraitLicence',
          type: 'select',
          options: [
            { label: 'Public domain', value: 'public-domain' },
            { label: 'CC0', value: 'cc0' },
            { label: 'CC BY 4.0', value: 'cc-by-4.0' },
            { label: 'CC BY-SA 4.0', value: 'cc-by-sa-4.0' },
            { label: 'CC BY 3.0', value: 'cc-by-3.0' },
            { label: 'CC BY-SA 3.0', value: 'cc-by-sa-3.0' },
            { label: 'Permission from the rights holder', value: 'permission' },
          ],
          validate: (v: unknown, { siblingData }: { siblingData: Record<string, unknown> }) =>
            !siblingData?.portrait || Boolean(v) || 'Choose the licence the portrait is published under.',
        },
        {
          name: 'portraitSource',
          type: 'text',
          admin: { description: 'Where the file came from, e.g. its Wikimedia Commons page' },
          validate: (v: unknown, { siblingData }: { siblingData: Record<string, unknown> }) =>
            !siblingData?.portrait || (typeof v === 'string' && /^https?:\/\//.test(v)) || 'Give the address of the source page.',
        },
      ],
    },
  ],
}

export const Subjects: CollectionConfig = {
  slug: 'subjects',
  admin: { useAsTitle: 'name', group: 'Reference' },
  access: staffWrite,
  labels: { singular: 'Topic', plural: 'Topics' },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'description', type: 'textarea', admin: { description: 'One or two sentences for the topic page, e.g. what the doctrine is about' } },
    slugField,
  ],
}

export const Statutes: CollectionConfig = {
  slug: 'statutes',
  admin: { useAsTitle: 'title', group: 'Reference' },
  access: staffWrite,
  fields: [
    { name: 'title', type: 'text', required: true, admin: { description: 'e.g. "Constitution of India"' } },
    { name: 'shortTitle', type: 'text' },
    { name: 'year', type: 'number' },
    slugField,
  ],
}

export const Tracks: CollectionConfig = {
  slug: 'tracks',
  // Readers see these as "Playlists" (/playlists); the slug stays for existing links and data.
  labels: { singular: 'Playlist', plural: 'Playlists' },
  admin: { useAsTitle: 'title', group: 'Reader' },
  access: staffWrite,
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'subject', type: 'relationship', relationTo: 'subjects', label: 'Topic' },
    { name: 'description', type: 'textarea' },
    {
      name: 'items',
      type: 'array',
      admin: { description: 'Cases in study order. Unpublished cases are skipped for readers.' },
      fields: [
        { name: 'judgment', type: 'relationship', relationTo: 'judgments', required: true },
        { name: 'note', type: 'text', admin: { description: 'One line on why this case is here' } },
      ],
    },
    slugField,
  ],
}
