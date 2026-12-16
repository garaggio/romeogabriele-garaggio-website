import { getBlockValue, idToUuid } from 'notion-utils'

import { rootNotionPageId, rootNotionSpaceId } from './config'
import { notion } from './notion-api'
import { isInSite } from './site-tree'

// File caricati in Notion, per il pulsante "Scarica" (app/api/download) e per
// i video (app/api/video). Sicurezza: si consegnano SOLO i file delle pagine
// Notion di questo sito. Si parte solo dall'id del blocco: si controlla che
// sia dello spazio Notion del sito, sotto la home, e si chiede a Notion
// l'indirizzo del suo file, sempre nuovo (quelli di Notion scadono).

const allowedHosts = new Set([
  'app.notion.com',
  'file.notion.com',
  'file.notion.so',
  'www.notion.so',
  'notion.so',
  'prod-files-secure.s3.us-west-2.amazonaws.com',
  's3.us-west-2.amazonaws.com'
])

export const isAllowed = (url: URL) =>
  url.protocol === 'https:' && allowedHosts.has(url.hostname)

const blockIdPattern = /^[0-9a-f]{8}-?([0-9a-f]{4}-?){3}[0-9a-f]{12}$/i
const fileBlocks = new Set(['file', 'image', 'video', 'pdf', 'audio'])

// lo spazio Notion del sito: quello della pagina principale (letto una volta)
let siteSpace: Promise<string | undefined> | undefined
const siteSpaceId = () =>
  (siteSpace ??= rootNotionSpaceId
    ? Promise.resolve(rootNotionSpaceId)
    : notion
        .getBlocks([idToUuid(rootNotionPageId)])
        .then((chunk) => {
          const entry = Object.values(chunk.recordMap?.block ?? {})[0]
          return (entry ? getBlockValue<any>(entry) : undefined)?.space_id
        })
        .catch(() => {
          siteSpace = undefined // riprova alla prossima richiesta
          return undefined
        }))

// l'indirizzo, appena chiesto a Notion, del file del blocco indicato: solo se
// il blocco è un file di una pagina di questo sito
export async function siteFileUrl(
  blockId: string,
  types: Set<string> = fileBlocks
): Promise<URL | undefined> {
  if (!blockIdPattern.test(blockId)) return
  try {
    const [space, chunk] = await Promise.all([
      siteSpaceId(),
      notion.getBlocks([blockId])
    ])
    const entry = Object.values(chunk.recordMap?.block ?? {})[0]
    const block: any = entry ? getBlockValue(entry) : undefined
    if (!space || block?.space_id !== space || !types.has(block.type)) {
      return
    }
    if (!(await isInSite(block.id, chunk.recordMap as any))) return
    const source: string | undefined = block.properties?.source?.[0]?.[0]
    if (!source) return
    const { signedUrls } = await notion.getSignedFileUrls([
      { url: source, permissionRecord: { table: 'block', id: block.id } }
    ])
    const fresh = signedUrls?.[0] ? new URL(signedUrls[0]) : undefined
    return fresh && isAllowed(fresh) ? fresh : undefined
  } catch {
    return undefined
  }
}
