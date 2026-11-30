import type { ExtendedRecordMap } from 'notion-types'
import { getBlockValue, getTextContent } from 'notion-utils'

// Data accanto a un titolo, come la colonna "Data di modifica" del Finder.
// In Notion: titolo 1, 2, 3, 4 (anche a scomparsa) o toggle, con 📅 (o 🗓️) e il
// testo della data in fondo: "Live Events 📅 oggi, 15:36". Il testo è libero;
// va bene anche una data di Notion (@).
// La data diventa una formula ("⁍") con un prefisso nostro: così non entra
// nell'indice della pagina e NotionPage.tsx la disegna al posto della formula.
export const headingDatePrefix = 'garaggio-date:'

const types = new Set([
  'header',
  'sub_header',
  'sub_sub_header',
  'header_4',
  'toggle'
])
const mark = /\s*(?:📅|🗓)️?\s*/u

const mentionedDate = (value: any): string => {
  if (!value?.start_date) return ''
  const format = (day: string, time?: string) => {
    const text = new Date(`${day}T12:00:00Z`).toLocaleDateString('it-IT', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC'
    })
    return time ? `${text}, ${time}` : text
  }
  const start = format(value.start_date, value.start_time)
  return value.end_date
    ? `${start} – ${format(value.end_date, value.end_time)}`
    : start
}

const plainText = (segments: any[]) =>
  segments
    .map(([text, decorations]) => {
      const date = decorations?.find(([type]: any) => type === 'd')?.[1]
      return date ? mentionedDate(date) : getTextContent([[text]])
    })
    .join('')
    .trim()

export function markHeadingDates(recordMap: ExtendedRecordMap) {
  for (const entry of Object.values(recordMap.block)) {
    const block: any = getBlockValue(entry)
    if (!types.has(block?.type)) continue

    const title: any[] = block.properties?.title ?? []
    const at = title.findIndex(([text]) => mark.test(text))
    if (at < 0) continue

    const [text, decorations] = title[at]
    const match = mark.exec(text)!
    const withText = (t: string) => (decorations ? [t, decorations] : [t])
    const name = [...title.slice(0, at), withText(text.slice(0, match.index))]
    const date = plainText([
      [text.slice(match.index + match[0].length)],
      ...title.slice(at + 1)
    ])
    // 📅 a inizio titolo o senza niente dopo: resta un'emoji qualsiasi
    if (!date || !plainText(name)) continue

    block.properties = {
      ...block.properties,
      title: [
        ...name.filter(([t]) => t),
        ['⁍', [['e', `${headingDatePrefix}${date}`]]]
      ]
    }
  }
}
