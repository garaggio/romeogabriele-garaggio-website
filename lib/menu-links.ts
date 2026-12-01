import type { ExtendedRecordMap } from 'notion-types'
import { getBlockValue, getTextContent, parsePageId } from 'notion-utils'

// Menu tasto destro 🖱️: una voce scritta "Nome | https://…" (o con la proprietà
// "Link" compilata) apre quel link al posto della sua sottopagina.
// lib/notion.ts (markContextMenus) legge il link e lo scrive in
// format.menu_link; qui diventa l'indirizzo vero.
// Vanno bene: un sito, una pagina o un blocco (anche copiati da Notion),
// "mailto:" e "tel:".

const notionHost =
  /^(?:(?:www|app)\.)?notion\.(?:so|com)$|(?:^|\.)notion\.site$/

export function resolveMenuLink(
  raw: string,
  mapPageUrl: (pageId: string) => string
): string | undefined {
  const link = raw.trim()
  // "garaggio.art/merch" e simili: manca https://
  const text = /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(link)
    ? `https://${link}`
    : link

  const isPath = /^\/(?!\/)/.test(text)
  let url: URL
  try {
    url = new URL(text, isPath ? 'https://www.notion.so' : undefined)
  } catch {
    return /^#[\da-f]{32}$/i.test(text) ? text : undefined
  }

  if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) return

  // pagina o blocco di Notion (o "/id" interno): l'indirizzo sul sito
  if (notionHost.test(url.hostname)) {
    const id =
      parsePageId(url.searchParams.get('p') ?? '') ||
      parsePageId(url.pathname.split('/').pop())
    if (id) return `${mapPageUrl(id)}${url.hash}`
  }

  return text
}

/** indirizzo della sottopagina (come lo scrive il menu) → cosa aprire */
export function getMenuLinks(
  recordMap: ExtendedRecordMap,
  mapPageUrl: (pageId: string) => string
): Map<string, string> {
  const links = new Map<string, string>()
  for (const entry of Object.values(recordMap.block)) {
    const block: any = getBlockValue(entry)
    const raw: string | undefined = block?.format?.menu_link
    const href = raw && resolveMenuLink(raw, mapPageUrl)
    if (href) links.set(mapPageUrl(block.id), href)
  }
  return links
}

// primo link della riga: indirizzo esterno ("a") o pagina menzionata ("p")
export const firstLink = (title: any[] | undefined) => {
  for (const segment of title ?? []) {
    for (const decoration of segment?.[1] ?? []) {
      if (decoration?.[0] === 'a' && decoration[1]) {
        return { url: String(decoration[1]) }
      }
      if (decoration?.[0] === 'p' && decoration[1]) {
        return { pageId: String(decoration[1]) }
      }
    }
  }
  return undefined
}

// Link scritto nel nome della voce: "Nome | https://…", oppure un link (Cmd+K)
// sul nome. Nel menu resta solo il nome, come testo normale: la voce intera
// apre il link. Notion può salvare l'indirizzo incollato come testo, come link
// o come menzione di una pagina o di un sito ("lm").
export function takeTitleLink(row: any): string | undefined {
  const title: any[] = row.properties?.title ?? []
  const bar = title.findIndex(([text]) => String(text).includes('|'))
  const linkOf = (segments: any[]) => {
    const link = firstLink(segments)
    if (link) return link.url ?? `/${link.pageId}`
    for (const [, decorations] of segments) {
      for (const [type, value] of decorations ?? []) {
        if (type === 'lm' && value?.href) return String(value.href)
      }
    }
    return undefined
  }

  let name = title
  let raw: string | undefined
  if (bar >= 0) {
    const [text, decorations] = title[bar]
    const at = String(text).indexOf('|')
    const withText = (t: string) => (decorations ? [t, decorations] : [t])
    name = [...title.slice(0, bar), withText(text.slice(0, at).trimEnd())]
    const rest = [withText(text.slice(at + 1)), ...title.slice(bar + 1)]
    const written = getTextContent(rest).trim()
    raw = linkOf(rest) ?? (/\s/.test(written) ? undefined : written)
  } else {
    raw = linkOf(title)
  }
  if (!raw || !resolveMenuLink(raw, (id) => id)) return undefined

  name = name
    .filter(([text]) => text && text !== '‣')
    .map(([text, decorations]) => [
      text,
      (decorations ?? []).filter(([type]: any) => type !== 'a')
    ])
  if (!getTextContent(name).trim()) return undefined
  row.properties = { ...row.properties, title: name }
  return raw
}

// Righe che servono solo al menu: la linea di separazione ("---", "——") e le
// voci che aprono un link. Nel menu restano; la loro sottopagina, vuota, non va
// su Google (app/sitemap.xml/route.ts, lib/page-metadata.ts).
export function isMenuOnlyPage(block: any): boolean {
  if (block?.parent_table !== 'collection') return false
  const title = getTextContent(block.properties?.title).trim()
  return /^(-{3,}|[—–]+)$/.test(title) || !!takeTitleLink({ ...block })
}
