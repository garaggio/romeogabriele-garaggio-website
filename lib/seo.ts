import type { ExtendedRecordMap } from 'notion-types'
import { getBlockValue, getTextContent } from 'notion-utils'

import * as config from './config'
import { defaultSocialImage } from './social-image'

// Dati per Google: non si vedono nella pagina.

const maxLength = 155
const minLength = 50
const textTypes = new Set(['text', 'quote', 'bulleted_list', 'numbered_list'])
const containers = new Set(['column_list', 'column', 'callout'])

/** le prime righe della pagina, per la descrizione nei risultati di Google */
export function getPageExcerpt(
  recordMap: ExtendedRecordMap
): string | undefined {
  const parts: string[] = []
  const length = () => parts.join(' ').length

  const visit = (ids: string[] = []) => {
    for (const id of ids) {
      if (length() >= maxLength) return
      const block: any = getBlockValue(recordMap.block[id])
      if (!block) continue
      if (textTypes.has(block.type)) {
        const text = getTextContent(block.properties?.title)
          .replaceAll(/\s+/g, ' ')
          .trim()
        // "[…]" sono appunti, "..." righe ancora da scrivere
        if (
          /\p{L}{2}/u.test(text) &&
          !/^\[.*\]$/.test(text) &&
          !parts.includes(text)
        ) {
          parts.push(text)
        }
      } else if (containers.has(block.type)) {
        visit(block.content)
      }
    }
  }
  const root: any = getBlockValue(Object.values(recordMap.block)[0])
  visit(root?.content)

  const text = parts.join(' ')
  if (text.length < minLength) return undefined
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength).replace(/[\s,;:.]*\S*$/, '')}…`
}

const siteUrl = `https://${config.domain}`
const personId = `${siteUrl}/#romeo-gabriele`
const websiteId = `${siteUrl}/#website`

/** dati strutturati: chi è, il sito e i suoi profili; nelle altre la pagina */
export function getStructuredData({
  isHome,
  title,
  description,
  url
}: {
  isHome: boolean
  title: string
  description: string
  url?: string
}) {
  const person = {
    '@type': 'Person',
    '@id': personId,
    name: 'Romeo Gabriele',
    alternateName: 'Garaggio',
    jobTitle: 'Musicista',
    description: config.description,
    url: siteUrl,
    image: new URL(defaultSocialImage, siteUrl).toString(),
    sameAs: (config.navigationLinks ?? [])
      .map((link) => link?.url)
      .filter((link) => link?.startsWith('https://'))
  }
  const website = {
    '@type': 'WebSite',
    '@id': websiteId,
    name: config.name,
    alternateName: ['Garaggio', config.domain],
    url: `${siteUrl}/`,
    inLanguage: 'it',
    publisher: { '@id': personId }
  }
  const page = {
    '@type': 'WebPage',
    '@id': url,
    url,
    name: title,
    description,
    inLanguage: 'it',
    isPartOf: { '@id': websiteId },
    about: { '@id': personId }
  }
  return {
    '@context': 'https://schema.org',
    '@graph': isHome ? [person, website] : [person, website, page]
  }
}
