import type { ExtendedRecordMap } from 'notion-types'
import { getBlockParentPage, getBlockValue, getTextContent } from 'notion-utils'

// Anteprima della pagina quando si condivide il link (WhatsApp, Facebook…):
// 1. l'immagine della pagina con didascalia che inizia con 📮. Il testo dopo
//    📮, facoltativo, è la descrizione. Sul sito l'immagine non si vede;
// 2. senza 📮, o se l'immagine non si legge: public/anteprima.jpg (il biglietto
//    da visita), uguale per tutte le pagine.
// Il nome del file ha una versione: cambiando public/anteprima.jpg va
// aumentata, così Meta e WhatsApp la rileggono.
export const defaultSocialImage = '/anteprima.jpg?v=1'

export const socialImageSize = { width: 1200, height: 630 }

const mark = /^\s*📮️?\s*/u

export interface SocialImage {
  blockId: string
  source?: string
  description?: string
}

/** l'immagine 📮 della pagina: la prima, se ce n'è più d'una */
function findSocialImages(recordMap: ExtendedRecordMap) {
  const rootId = Object.keys(recordMap.block)[0]
  return Object.values(recordMap.block)
    .map((entry) => getBlockValue(entry) as any)
    .filter(
      (block) =>
        block?.type === 'image' &&
        block.alive !== false &&
        mark.test(getTextContent(block.properties?.caption)) &&
        getBlockParentPage(block, recordMap)?.id === rootId
    )
}

export function getSocialImage(
  recordMap: ExtendedRecordMap
): SocialImage | undefined {
  const [image] = findSocialImages(recordMap)
  if (!image) return undefined
  return {
    blockId: image.id,
    source: image.properties?.source?.[0]?.[0],
    description:
      getTextContent(image.properties.caption).replace(mark, '').trim() ||
      undefined
  }
}

/** toglie dalla pagina le immagini 📮 e ne tiene i dati in format.g_social */
export function markSocialImage(recordMap: ExtendedRecordMap) {
  const social = getSocialImage(recordMap)
  if (!social) return

  for (const image of findSocialImages(recordMap)) {
    const parent: any = getBlockValue(recordMap.block[image.parent_id])
    if (parent?.content) {
      parent.content = parent.content.filter((id: string) => id !== image.id)
    }
  }
  const root: any = getBlockValue(Object.values(recordMap.block)[0])
  root.format = { ...root.format, g_social: social }
}
