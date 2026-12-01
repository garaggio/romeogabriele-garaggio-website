import 'server-only'

import { notFound } from 'next/navigation'

import type { PageProps } from '@/lib/types'
import { getPageMetadataInfo } from '@/lib/page-metadata'
import { getStructuredData } from '@/lib/seo'

import { NotionPage } from './NotionPage'

export function NotionPageRoute({ pageProps }: { pageProps: PageProps }) {
  const { error, pageId, recordMap, site, generatedAt } = pageProps

  if (error || !pageId || !recordMap || !site) {
    notFound()
  }

  const { canonicalPageUrl, searchDescription, isHome, isListed, title } =
    getPageMetadataInfo(pageProps)
  // dati per Google (lib/seo.ts): non si vedono nella pagina
  const jsonLd = isListed
    ? JSON.stringify(
        getStructuredData({
          isHome,
          title,
          description: searchDescription,
          url: canonicalPageUrl
        })
      ).replaceAll('<', '\\u003c')
    : undefined

  return (
    <>
      {jsonLd && (
        <script
          type='application/ld+json'
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      )}

      <NotionPage
        pageId={pageId}
        recordMap={recordMap}
        site={site}
        generatedAt={generatedAt}
      />
    </>
  )
}
