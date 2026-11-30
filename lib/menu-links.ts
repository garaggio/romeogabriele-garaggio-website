import type { ExtendedRecordMap } from 'notion-types'
import { getBlockValue, parsePageId } from 'notion-utils'

// Menu tasto destro 🖱️: la proprietà "Link" di una riga del database dice cosa
// apre la voce al posto della sua sottopagina (vuota = la sottopagina).
// lib/notion.ts (markContextMenus) legge la proprietà e la scrive in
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
