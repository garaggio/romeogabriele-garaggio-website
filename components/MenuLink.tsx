import * as React from 'react'

import * as config from '@/lib/config'

/** voci del menu tasto destro con un link proprio (lib/menu-links.ts) */
export const MenuLinksContext = React.createContext<Map<string, string>>(
  new Map()
)

const isExternal = (href: string) => {
  if (!/^https?:/i.test(href)) return false
  return new URL(href).hostname.replace(/^www\./, '') !== config.domain
}

// Link alle pagine: le righe dei menu 🖱️ con la proprietà "Link" aprono quella.
// I siti esterni in una nuova scheda, il resto nella stessa.
export function PageLink(props: React.ComponentProps<'a'>) {
  const links = React.useContext(MenuLinksContext)
  const href = props.className?.includes('notion-list-item')
    ? links.get(props.href ?? '')
    : undefined
  if (!href) return <a {...props} />

  return isExternal(href) ? (
    <a {...props} href={href} target='_blank' rel='noopener noreferrer' />
  ) : (
    <a {...props} href={href} />
  )
}
