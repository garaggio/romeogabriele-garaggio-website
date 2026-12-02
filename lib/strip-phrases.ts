import ExpiryMap from 'expiry-map'
import type { ExtendedRecordMap } from 'notion-types'
import {
  getBlockParentPage,
  getBlockValue,
  getTextContent,
  parsePageId
} from 'notion-utils'
import pMemoize from 'p-memoize'

import { rootNotionPageId } from './config'
import { notion } from './notion-api'

// Frasi della striscia in fondo (components/Footer.tsx): toccandola compare
// youtuyoutuyou', poi una frase per tocco, nell'ordine scritto.
// In Notion: nella home un callout con icona 💬 (o 💬 all'inizio della prima
// riga), una frase per riga (anche più righe nello stesso blocco, con Maiusc +
// Invio). Sul sito il callout non si vede.

const marks = ['💬']
const maxPhrases = 100
const maxLength = 200

const startsWithMark = (text: string) => marks.some((m) => text.startsWith(m))
const withoutMark = (text: string) =>
  marks.reduce((t, m) => (t.startsWith(m) ? t.slice(m.length) : t), text).trim()

function findPhraseCallouts(recordMap: ExtendedRecordMap) {
  const rootId = Object.keys(recordMap.block)[0]
  return Object.values(recordMap.block)
    .map((entry) => getBlockValue(entry) as any)
    .filter((block) => {
      if (block?.type !== 'callout' || block.alive === false) return false
      const first: any = block.content?.[0]
        ? getBlockValue(recordMap.block[block.content[0]])
        : undefined
      const marked =
        marks.includes(block.format?.page_icon) ||
        startsWithMark(getTextContent(block.properties?.title).trim()) ||
        (first?.type === 'text' &&
          startsWithMark(getTextContent(first.properties?.title).trim()))
      return marked && getBlockParentPage(block, recordMap)?.id === rootId
    })
}

/** le frasi dei callout 💬 della pagina, nell'ordine */
export function readStripPhrases(recordMap: ExtendedRecordMap): string[] {
  const phrases: string[] = []
  for (const callout of findPhraseCallouts(recordMap)) {
    const lines: string[] = (callout.content ?? []).map((id: string) => {
      const block: any = getBlockValue(recordMap.block[id])
      return ['text', 'bulleted_list', 'numbered_list', 'quote'].includes(
        block?.type
      )
        ? getTextContent(block.properties?.title)
        : ''
    })
    for (const [i, text] of lines.entries()) {
      for (const raw of text.split('\n')) {
        // la prima riga che inizia con 💬 è il titolo del callout
        if (i === 0 && startsWithMark(raw.trim())) continue
        const line = withoutMark(raw).replaceAll(/\s+/g, ' ').trim()
        if (line) phrases.push(line.slice(0, maxLength))
      }
    }
  }
  return phrases.slice(0, maxPhrases)
}

/** toglie dalla pagina i callout 💬 */
export function hideStripPhrases(recordMap: ExtendedRecordMap) {
  for (const callout of findPhraseCallouts(recordMap)) {
    const parent: any = getBlockValue(recordMap.block[callout.parent_id])
    if (parent?.content) {
      parent.content = parent.content.filter((id: string) => id !== callout.id)
    }
  }
}

// le frasi servono in ogni pagina, ma stanno nella home: si leggono al più
// una volta al minuto
const readHomePhrases = pMemoize(
  async () => readStripPhrases(await notion.getPage(rootNotionPageId)),
  { cache: new ExpiryMap(60_000) }
)

export async function getStripPhrases(
  recordMap: ExtendedRecordMap
): Promise<string[]> {
  const pageId = Object.keys(recordMap.block)[0]
  if (pageId && parsePageId(pageId) === parsePageId(rootNotionPageId)) {
    return readStripPhrases(recordMap)
  }
  return readHomePhrases().catch(() => [])
}
