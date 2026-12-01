import type { ExtendedRecordMap } from 'notion-types'
import {
  getBlockValue,
  getTextContent,
  idToUuid,
  parsePageId
} from 'notion-utils'

import { rootNotionPageId, rootNotionSpaceId } from './config'
import { notion } from './notion-api'

// Il sito mostra SOLO ciò che sta sotto la home: dalla pagina (o dal file) si
// risale di genitore in genitore. Se non si arriva alla home, per il sito non
// esiste, anche se in Notion è pubblicata e dello stesso spazio.
// Vale per le pagine (lib/acl.ts), le anteprime 📮 (api/social-image) e il
// pulsante "Scarica" (api/download).

const maxSteps = 40
// le risposte positive si ricordano per un po': si chiede meno a Notion
const maxAge = 10 * 60 * 1000
const maxRemembered = 2000
const known = new Map<string, { at: number; hidden: boolean }>()

const rootId = idToUuid(parsePageId(rootNotionPageId, { uuid: false })!)

async function readRecord(table: string, id: string): Promise<any> {
  const res: any = await notion.fetch({
    endpoint: 'syncRecordValuesMain',
    body: {
      requests: [
        {
          pointer: { table, id, spaceId: rootNotionSpaceId ?? undefined },
          version: -1
        }
      ]
    }
  })
  return getBlockValue(res?.recordMap?.[table]?.[id])
}

const secretIcons = ['🙈']

// titolo e prima riga del callout: il segno può stare in tutti e due
const calloutLines = (block: any, first: any) => [
  getTextContent(block.properties?.title).trim(),
  first?.type === 'text' ? getTextContent(first.properties?.title).trim() : ''
]

/** callout 🙈: icona, oppure inizio del titolo o della prima riga */
export function isSecretCallout(block: any, first: any): boolean {
  if (block?.type !== 'callout') return false
  return (
    secretIcons.includes(block.format?.page_icon) ||
    calloutLines(block, first).some((line) =>
      secretIcons.some((i) => line.startsWith(i))
    )
  )
}

// "🙈🔍": le pagine del callout restano nascoste sul sito ma vanno su Google.
// 🔍 (o 🔎) subito dopo 🙈, oppure a inizio riga se 🙈 è l'icona.
const searchableLine = /^(?:🙈\s*)?(?:🔍|🔎)/u
const isSearchable = (block: any, first: any) =>
  calloutLines(block, first).some((line) => searchableLine.test(line))

/**
 * Dove sta il blocco: undefined se non è sotto la home; "hidden" se sta dentro
 * un callout 🙈 senza 🔍 (la pagina si apre, ma non va su Google). Se Notion non
 * risponde lancia un errore (la pagina già pronta resta com'è), non dice "no".
 */
export async function getPlace(
  blockId: string,
  recordMap?: ExtendedRecordMap
): Promise<{ hidden: boolean } | undefined> {
  const startId = parsePageId(blockId, { uuid: true })
  if (!startId) return undefined

  const read = async (table: string, id: string) => {
    const local = (recordMap as any)?.[table]?.[id]
    return (local && getBlockValue<any>(local)) || readRecord(table, id)
  }

  const steps: Array<{ id: string; secret: boolean }> = []
  let table = 'block'
  let id = startId
  for (let step = 0; step < maxSteps; step++) {
    const remembered = known.get(id)
    const fresh = remembered && Date.now() - remembered.at < maxAge
    if (id === rootId || fresh) {
      // l'età resta quella della verifica: non si rinnova da sola
      const at = fresh ? remembered.at : Date.now()
      let hidden = fresh ? remembered.hidden : false
      if (known.size > maxRemembered) known.clear()
      for (const { id: child, secret } of steps.toReversed()) {
        hidden ||= secret
        known.set(child, { at, hidden })
      }
      return { hidden }
    }

    const record = await read(table, id)
    if (!record?.parent_id || record.alive === false) return undefined

    const firstId = record.type === 'callout' ? record.content?.[0] : undefined
    const first = firstId ? await read('block', firstId) : undefined
    const secret =
      isSecretCallout(record, first) && !isSearchable(record, first)
    steps.push({ id, secret })

    if (record.parent_table !== 'block' && record.parent_table !== 'collection')
      return undefined
    table = record.parent_table
    id = record.parent_id
  }
  return undefined
}

export const isInSite = async (
  blockId: string,
  recordMap?: ExtendedRecordMap
) => !!(await getPlace(blockId, recordMap))
