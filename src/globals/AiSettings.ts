import type { Field, GlobalConfig } from 'payload'

import { isAdmin } from '../access/staff'
import { MASK, encryptSecret } from '../lib/ai/secrets'

/**
 * Which service translates audio scripts and which one speaks them, chosen in the
 * admin (Settings → AI services). Keys are encrypted before they are stored and are
 * never sent back to the browser: the form shows "•••• saved" instead.
 */
function keyFields(name: string, description: string): Field[] {
  const stored = `${name}Stored`
  return [
    {
      name,
      type: 'text',
      virtual: true,
      label: 'API key',
      admin: { description, autoComplete: 'off' },
      hooks: {
        beforeChange: [
          ({ value, siblingData }) => {
            if (siblingData[`${name}Remove`]) siblingData[stored] = null
            else if (typeof value === 'string' && value.trim() && value !== MASK) siblingData[stored] = encryptSecret(value.trim())
            return undefined
          },
        ],
        afterRead: [({ siblingData }) => (siblingData?.[stored] ? MASK : '')],
      },
    },
    { name: `${name}Remove`, type: 'checkbox', virtual: true, label: 'Remove the saved key' },
    { name: stored, type: 'text', admin: { hidden: true } },
  ]
}

const selfHostedUrl: Field = {
  name: 'baseUrl',
  type: 'text',
  label: 'Service URL',
  admin: {
    description: 'Where the LexBrief model service runs, e.g. http://models:8000 (see services/indic-models).',
    condition: (_, s) => s?.provider === 'selfHosted',
  },
}

export const AiSettings: GlobalConfig = {
  slug: 'ai-settings',
  label: 'AI services',
  admin: { group: 'Settings', description: 'Services that translate and voice the audio brief. Only admins can see or change this page.' },
  access: { read: isAdmin, update: isAdmin },
  fields: [
    {
      type: 'group',
      name: 'translation',
      label: 'Translation (English script → Hindi, Tamil)',
      fields: [
        {
          name: 'provider',
          type: 'select',
          required: true,
          defaultValue: 'none',
          options: [
            { label: 'Off', value: 'none' },
            { label: 'Self-hosted (IndicTrans2)', value: 'selfHosted' },
            { label: 'Sarvam', value: 'sarvam' },
          ],
        },
        selfHostedUrl,
        {
          name: 'model',
          type: 'text',
          defaultValue: 'sarvam-translate:v1',
          admin: { description: 'Sarvam model, e.g. sarvam-translate:v1 or mayura:v1', condition: (_, s) => s?.provider === 'sarvam' },
        },
        ...keyFields('apiKey', 'Sarvam API subscription key, or the token the self-hosted service expects (if it has one).'),
      ],
    },
    {
      type: 'group',
      name: 'speech',
      label: 'Speech (text to speech)',
      fields: [
        {
          name: 'provider',
          type: 'select',
          required: true,
          defaultValue: 'none',
          options: [
            { label: 'Off', value: 'none' },
            { label: 'Self-hosted (Indic Parler-TTS)', value: 'selfHosted' },
            { label: 'Sarvam (Bulbul)', value: 'sarvam' },
          ],
        },
        selfHostedUrl,
        {
          name: 'model',
          type: 'text',
          defaultValue: 'bulbul:v3',
          admin: { description: 'Sarvam model, e.g. bulbul:v3 or bulbul:v4-flash', condition: (_, s) => s?.provider === 'sarvam' },
        },
        {
          name: 'languages',
          type: 'select',
          hasMany: true,
          required: true,
          defaultValue: ['en'],
          options: [
            { label: 'English', value: 'en' },
            { label: 'Hindi', value: 'hi' },
            { label: 'Tamil', value: 'ta' },
          ],
          admin: { description: 'Audio is made in each of these once a brief is verified. Hindi and Tamil need translation turned on.' },
        },
        {
          type: 'row',
          fields: [
            { name: 'voiceEn', type: 'text', label: 'English voice', admin: { description: 'Speaker name, e.g. anand (Sarvam)' } },
            { name: 'voiceHi', type: 'text', label: 'Hindi voice' },
            { name: 'voiceTa', type: 'text', label: 'Tamil voice' },
          ],
        },
        ...keyFields('apiKey', 'Sarvam API subscription key, or the token the self-hosted service expects (if it has one).'),
      ],
    },
  ],
}
