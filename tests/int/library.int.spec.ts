import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { pool } from '@/lib/auth/server'
import { addNote, deleteNote, isSaved, listNotes, listSaved, saveCase, unsaveCase } from '@/lib/library'

/** Eng review OV-11: a library row is only ever read or changed by its owner. */
let payload: Payload
const tag = `lib${Date.now()}`
const alice = `alice-${tag}`
const bob = `bob-${tag}`
const ids: Record<string, number> = {}
const sys = { overrideAccess: true } as const

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  for (const id of [alice, bob])
    await pool.query(`INSERT INTO reader (id, name, email, "emailVerified") VALUES ($1, $1, $2, false)`, [id, `${id}@lexbrief.test`])
  const court = await payload.create({ collection: 'courts', data: { name: `Court ${tag}`, shortName: 'TC', slug: `court-${tag}` }, ...sys })
  ids.court = court.id
  for (const [key, visibility] of [
    ['open', 'published'],
    ['shut', 'hidden'],
  ] as const) {
    const j = await payload.create({
      collection: 'judgments',
      data: { title: `${key} ${tag}`, slug: `${key}-${tag}`, court: court.id, decisionDate: '2017-08-24', visibility },
      ...sys,
    })
    ids[key] = j.id
  }
})

afterAll(async () => {
  await pool.query(`DELETE FROM reader WHERE id = ANY($1)`, [[alice, bob]])
  await payload.delete({ collection: 'judgments', where: { id: { in: [ids.open, ids.shut] } }, ...sys })
  await payload.delete({ collection: 'courts', id: ids.court, ...sys })
})

describe('saved cases', () => {
  it('belong to the reader who saved them', async () => {
    expect(await saveCase(alice, ids.open)).toBe(true)
    expect(await isSaved(alice, ids.open)).toBe(true)
    expect(await isSaved(bob, ids.open)).toBe(false)
    expect((await listSaved(alice)).map((s) => s.judgmentId)).toEqual([ids.open])
    expect(await listSaved(bob)).toEqual([])
  })

  it('cannot include an unpublished judgment', async () => {
    expect(await saveCase(alice, ids.shut)).toBe(false)
    expect(await isSaved(alice, ids.shut)).toBe(false)
  })

  it("one reader's unsave does not touch another's", async () => {
    await saveCase(bob, ids.open)
    await unsaveCase(bob, ids.open)
    expect(await isSaved(alice, ids.open)).toBe(true)
  })
})

describe('notes', () => {
  it('are listed and deleted only by their owner', async () => {
    const note = await addNote(alice, ids.open, '  Dignity is the thread.  ', 'o1-p169')
    expect(note).toMatchObject({ body: 'Dignity is the thread.', anchor: 'o1-p169' })
    expect(await listNotes(bob, ids.open)).toEqual([])
    expect(await deleteNote(bob, note!.id)).toBe(false)
    expect(await listNotes(alice, ids.open)).toHaveLength(1)
    expect(await deleteNote(alice, note!.id)).toBe(true)
  })

  it('drop malformed anchors, refuse empty text and unpublished cases', async () => {
    expect((await addNote(alice, ids.open, 'x', '"><script>'))?.anchor).toBeNull()
    expect(await addNote(alice, ids.open, '   ')).toBeNull()
    expect(await addNote(alice, ids.shut, 'hidden')).toBeNull()
  })
})
