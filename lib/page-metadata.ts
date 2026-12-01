import 'server-only'

import { createHash } from 'node:crypto'

import type { Metadata } from 'next'
import {
  getBlockTitle,
  getBlockValue,
  getPageProperty,
  parsePageId
} from 'notion-utils'

import type { PageProps } from './types'
import * as config from './config'
import { getSocialImageUrl } from './get-social-image-url'
import { getCanonicalPageUrl } from './map-page-url'
import { isMenuOnlyPage } from './menu-links'
import { getPageExcerpt } from './seo'
import { type SocialImage, socialImageSize } from './social-image'

export interface PageMetadataInfo {
  canonicalPageUrl?: string
  description: string
  /** descrizione per Google; "description" è quella delle anteprime */
  searchDescription: string
  isHome: boolean
  /** false: pagina che serve solo al menu, non va su Google */
  isListed: boolean
  socialImageUrl?: string
  title: string
  /** nome della scheda del browser: titolo e sottotitolo 🔠, se c'è */
  tabTitle: string
}

export function getPageMetadataInfo({
  site,
  recordMap,
  pageId,
  hidden
}: PageProps): PageMetadataInfo {
  const keys = Object.keys(recordMap?.block || {})
  const block = getBlockValue(recordMap?.block?.[keys[0]!])
  const title =
    (block && recordMap && getBlockTitle(block, recordMap)) ||
    site?.name ||
    config.name
  // con il sottotitolo (🔠 in Notion, vedi markTitleOptions in lib/notion.ts)
  // la scheda del browser mostra tutti e due, in testo semplice su una riga:
  // «Romeo Gabriele \Garaggio\Studio»
  const subtitle = String((block as any)?.format?.g_subtitle ?? '')
    .replaceAll(/\s+/g, ' ')
    .trim()
  const tabTitle = subtitle ? `${title} ${subtitle}` : title
  const social: SocialImage | undefined = (block as any)?.format?.g_social
  const isHome =
    !!pageId && parsePageId(pageId) === parsePageId(config.rootNotionPageId)
  const ownDescription =
    social?.description ||
    (block &&
      recordMap &&
      getPageProperty<string>('Description', block, recordMap))
  const description = ownDescription || site?.description || config.description
  const searchDescription =
    ownDescription ||
    (!isHome && recordMap && getPageExcerpt(recordMap)) ||
    description
  const isListed = !hidden && !isMenuOnlyPage(block)
  const socialImageUrl =
    getSocialImageUrl(pageId, {
      social,
      version: createHash('sha256')
        .update(JSON.stringify([social?.blockId, social?.source]))
        .digest('hex')
        .slice(0, 8)
    }) ?? undefined
  const canonicalPageUrl =
    !config.isDev && site && recordMap && pageId
      ? getCanonicalPageUrl(site, recordMap)(pageId)
      : undefined

  return {
    canonicalPageUrl,
    description,
    searchDescription,
    isHome,
    isListed,
    socialImageUrl,
    title,
    tabTitle
  }
}

export function createPageMetadata(pageProps: PageProps): Metadata {
  if (pageProps.error) {
    return {
      title: 'Notion Page Not Found'
    }
  }

  const {
    canonicalPageUrl,
    description,
    searchDescription,
    isHome,
    isListed,
    socialImageUrl,
    title,
    tabTitle
  } = getPageMetadataInfo(pageProps)
  const { site } = pageProps
  // anteprima del link: sulla home il nome del sito, altrove il titolo
  const shareTitle = isHome ? site?.name || config.name : title

  return {
    title: tabTitle,
    description: searchDescription,
    robots: {
      index: isListed,
      follow: true
    },
    alternates: {
      canonical: canonicalPageUrl,
      types: {
        'application/rss+xml': [
          {
            url: '/feed',
            title: site?.name || config.name
          }
        ]
      }
    },
    openGraph: {
      type: 'website',
      siteName: site?.name || config.name,
      title: shareTitle,
      description,
      url: canonicalPageUrl,
      images: socialImageUrl
        ? [{ url: socialImageUrl, ...socialImageSize, alt: shareTitle }]
        : undefined
    },
    twitter: {
      card: socialImageUrl ? 'summary_large_image' : 'summary',
      creator: config.twitter ? `@${config.twitter}` : undefined,
      title: shareTitle,
      description,
      images: socialImageUrl ? [socialImageUrl] : undefined
    },
    other: site?.domain
      ? {
          'twitter:domain': site.domain
        }
      : undefined
  }
}
