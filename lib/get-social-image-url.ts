import { api, host } from './config'
import { defaultSocialImage, type SocialImage } from './social-image'

/**
 * Indirizzo dell'immagine di anteprima (vedi lib/social-image.ts). "version"
 * cambia quando cambia l'immagine: Meta e WhatsApp la tengono in memoria per
 * indirizzo.
 */
export function getSocialImageUrl(
  pageId: string | undefined,
  { social, version }: { social?: SocialImage; version?: string } = {}
) {
  try {
    const id = pageId?.replaceAll('-', '')
    if (!id || !social) {
      return new URL(defaultSocialImage, host).toString()
    }

    const url = new URL(api.getSocialImage, host)
    url.searchParams.set('id', id)
    if (version) url.searchParams.set('v', version)
    return url.toString()
  } catch (err: any) {
    console.warn('error invalid social image url', pageId, err.message)
  }

  return null
}
