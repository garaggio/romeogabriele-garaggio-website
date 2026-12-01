import type { ExtendedRecordMap } from 'notion-types'
import { getBlockValue, parsePageId } from 'notion-utils'
import sharp from 'sharp'

import * as config from '@/lib/config'
import { mapImageUrl } from '@/lib/map-image-url'
import { notion } from '@/lib/notion-api'
import { isInSite } from '@/lib/site-tree'
import {
  defaultSocialImage,
  getSocialImage,
  socialImageSize
} from '@/lib/social-image'

// Foto 📮 di una pagina, pronta per l'anteprima (vedi lib/social-image.ts)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const pageId = parsePageId(searchParams.get('id') || config.rootNotionPageId)
  if (!pageId) {
    return new Response('Invalid notion page id', { status: 400 })
  }

  try {
    const recordMap = await notion.getPage(pageId)
    const block = getBlockValue(Object.values(recordMap.block)[0])

    // solo pagine del nostro spazio Notion, sotto la home (lib/site-tree.ts)
    if (
      !block ||
      (config.rootNotionSpaceId &&
        block.space_id &&
        block.space_id !== config.rootNotionSpaceId) ||
      !(await isInSite(block.id, recordMap))
    ) {
      return new Response('Not found', { status: 404 })
    }

    const image = await chosenImage(recordMap)
    if (!image) throw new Error('nessuna immagine 📮 leggibile')
    return new Response(new Uint8Array(image), {
      headers: {
        'content-type': 'image/jpeg',
        'cache-control':
          'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400'
      }
    })
  } catch (err: any) {
    console.warn('social image error', pageId, err.message)
    return Response.redirect(new URL(defaultSocialImage, config.host), 307)
  }
}

// JPEG leggero: WhatsApp scarta le immagini pesanti
const toJpeg = (image: Uint8Array) =>
  sharp(image)
    .rotate()
    .resize({
      ...socialImageSize,
      fit: 'cover',
      position: 'centre'
    })
    .flatten({ background: '#0a1a9e' })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer()

// l'immagine 📮 della pagina; se manca o non si legge, undefined
async function chosenImage(recordMap: ExtendedRecordMap) {
  const social = getSocialImage(recordMap)
  if (!social?.source) return undefined

  const block: any = getBlockValue(recordMap.block[social.blockId])
  const urls = [
    recordMap.signed_urls?.[social.blockId],
    mapImageUrl(social.source, block)
  ]
  for (const url of urls) {
    if (!url) continue
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
      if (!res.ok) continue
      return await toJpeg(new Uint8Array(await res.arrayBuffer()))
    } catch (err: any) {
      console.warn('social image 📮 error', social.blockId, err.message)
    }
  }
  return undefined
}
