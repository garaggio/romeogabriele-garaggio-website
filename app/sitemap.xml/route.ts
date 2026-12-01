import { getBlockValue, uuidToId } from 'notion-utils'
import pMap from 'p-map'

import { host, rootNotionPageId } from '@/lib/config'
import { getSiteMap } from '@/lib/get-site-map'
import { isMenuOnlyPage } from '@/lib/menu-links'
import { getPlace } from '@/lib/site-tree'
import type { SiteMap } from '@/lib/types'

export const revalidate = 28_800

export async function GET() {
  const siteMap = await getSiteMap()

  const listed = await pMap(
    Object.entries(siteMap.canonicalPageMap),
    async ([path, pageId]) => ((await isListed(siteMap, pageId)) ? [path] : []),
    { concurrency: 4 }
  )

  return new Response(createSitemap(listed.flat()), {
    headers: {
      'Cache-Control': 'public, max-age=28800, stale-while-revalidate=28800',
      'Content-Type': 'text/xml'
    }
  })
}

// la home è già in cima; righe del menu e pagine 🙈 non vanno su Google
async function isListed(siteMap: SiteMap, pageId: string) {
  if (uuidToId(pageId) === rootNotionPageId) return false
  const recordMap = siteMap.pageMap[pageId]
  if (isMenuOnlyPage(getBlockValue(recordMap?.block[pageId]))) return false
  // pagine nei callout 🙈 (se Notion non risponde resta la mappa di prima)
  const place = await getPlace(pageId, recordMap ?? undefined)
  return !!place && !place.hidden
}

const createSitemap = (paths: string[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>
  <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
    <url>
      <loc>${host}/</loc>
    </url>

    ${paths
      .map((canonicalPagePath) =>
        `
          <url>
            <loc>${host}/${canonicalPagePath}</loc>
          </url>
        `.trim()
      )
      .join('')}
  </urlset>
`
