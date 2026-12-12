import type { CollectionConfig } from 'payload'

import { isAdmin, isAdminFieldLevel, isAdminOrSelf } from '../access/staff'

/**
 * Staff accounts for the Payload admin panel: the editor (admin) and legal
 * reviewers. Students never sign in here; they use the reader auth (T3).
 */
export const Staff: CollectionConfig = {
  slug: 'staff',
  labels: { singular: 'Staff member', plural: 'Staff' },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['name', 'email', 'role'],
  },
  auth: {
    tokenExpiration: 60 * 60 * 8, // one working day
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
  },
  access: {
    // Anyone may reach the login screen; only admins manage staff.
    // The first account is created through Payload's create-first-user screen.
    create: isAdmin,
    read: isAdminOrSelf,
    update: isAdminOrSelf,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'admin',
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Reviewer', value: 'reviewer' },
      ],
      saveToJWT: true,
      access: {
        // A reviewer cannot promote themselves.
        update: isAdminFieldLevel,
      },
      admin: {
        description: 'Reviewers verify and publish briefs. Admins also manage staff and settings.',
      },
    },
    {
      name: 'showNameOnStamp',
      type: 'checkbox',
      defaultValue: false,
      label: 'Show my name on the verification stamp',
      admin: {
        description:
          'Only with written consent. When off, briefs read "Verified by a legal reviewer".',
      },
    },
  ],
}
