import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

const admin = { email: 'int-admin@lexbrief.test', password: 'int-only-password-1', name: 'Int Admin', role: 'admin' as const }
const reviewer = { email: 'int-reviewer@lexbrief.test', password: 'int-only-password-2', name: 'Int Reviewer', role: 'reviewer' as const }

const cleanup = async () => {
  await payload.delete({
    collection: 'staff',
    where: { email: { in: [admin.email, reviewer.email] } },
    overrideAccess: true,
  })
}

describe('Foundation', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await cleanup()
    await payload.create({ collection: 'staff', data: admin, overrideAccess: true })
    await payload.create({ collection: 'staff', data: reviewer, overrideAccess: true })
  })

  afterAll(async () => {
    await cleanup()
  })

  it('has pgvector installed by migrations', async () => {
    const db = payload.db as unknown as { drizzle: { execute: (q: string) => Promise<{ rows: unknown[] }> } }
    const res = await db.drizzle.execute("select 1 from pg_extension where extname = 'vector'")
    expect(res.rows.length).toBe(1)
  })

  it('lets an admin see every staff member', async () => {
    const user = (await payload.find({ collection: 'staff', where: { email: { equals: admin.email } }, overrideAccess: true })).docs[0]
    const res = await payload.find({ collection: 'staff', user, overrideAccess: false })
    const emails = res.docs.map((d) => d.email)
    expect(emails).toEqual(expect.arrayContaining([admin.email, reviewer.email]))
  })

  it('shows a reviewer only their own staff record', async () => {
    const user = (await payload.find({ collection: 'staff', where: { email: { equals: reviewer.email } }, overrideAccess: true })).docs[0]
    const res = await payload.find({ collection: 'staff', user, overrideAccess: false })
    expect(res.docs.map((d) => d.email)).toEqual([reviewer.email])
  })

  it('does not let a reviewer create staff', async () => {
    const user = (await payload.find({ collection: 'staff', where: { email: { equals: reviewer.email } }, overrideAccess: true })).docs[0]
    await expect(
      payload.create({
        collection: 'staff',
        data: { email: 'sneaky@lexbrief.test', password: 'x-x-x-x-x-1', name: 'Sneaky', role: 'admin' },
        user,
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('ignores a reviewer trying to promote themselves', async () => {
    const user = (await payload.find({ collection: 'staff', where: { email: { equals: reviewer.email } }, overrideAccess: true })).docs[0]
    const updated = await payload.update({
      collection: 'staff',
      id: user.id,
      data: { role: 'admin' },
      user,
      overrideAccess: false,
    })
    expect(updated.role).toBe('reviewer')
  })

  it('refuses anonymous reads of staff', async () => {
    await expect(payload.find({ collection: 'staff', overrideAccess: false })).rejects.toThrow()
  })
})
