import type { MetadataRoute } from 'next'

import { publishedSlugs } from '@/lib/content'
import { listCourts, listJudges, listPlaylists, listTopics } from '@/lib/content/browse'
import { siteUrl } from '@/lib/site'

export const dynamic = 'force-dynamic'
export const revalidate = 3600

/** Published pages only (R1): hidden judgments never appear here. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl()
  const [cases, courts, judges, topics, playlists] = await Promise.all([publishedSlugs(), listCourts(), listJudges(), listTopics(), listPlaylists()])
  const page = (path: string, priority: number, lastModified?: string): MetadataRoute.Sitemap[number] => ({
    url: `${base}${path}`,
    priority,
    ...(lastModified ? { lastModified } : {}),
  })
  return [
    page('/', 1),
    ...['/cases', '/courts', '/judges', '/playlists', '/topics'].map((p) => page(p, 0.7)),
    page('/sources', 0.3),
    page('/privacy', 0.3),
    ...cases.map((c) => page(`/judgments/${c.slug}`, 0.9, c.updatedAt)),
    ...playlists.map((p) => page(`/playlists/${p.slug}`, 0.6)),
    ...topics.map((t) => page(`/topics/${t.slug}`, 0.6)),
    ...courts.map((c) => page(`/courts/${c.slug}`, 0.5)),
    ...judges.map((j) => page(`/judges/${j.slug}`, 0.4)),
  ]
}
