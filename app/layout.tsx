// used for rendering equations (optional)
import 'katex/dist/katex.min.css'
// used for code syntax highlighting (optional)
import 'prismjs/themes/prism-coy.css'
// core styles shared by all of react-notion-x (required)
import 'react-notion-x/styles.css'
// global styles shared across the entire site
import '@/styles/global.css'
// global style overrides for notion
import '@/styles/notion.css'
// global style overrides for prism theme (optional)
import '@/styles/prism-theme.css'

import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

import * as config from '@/lib/config'

import { Providers } from './providers'

export const metadata: Metadata = {
  metadataBase: new URL(config.host),
  title: config.name,
  description: config.description,
  manifest: '/manifest.json',
  // icone fatte da public/icons/cartella.png (?v=: cambia il numero quando
  // rifai le icone, così i browser non tengono quelle vecchie): trasparenti per la scheda del
  // browser, sullo sfondo blu del sito per la home del telefono
  icons: {
    shortcut: '/favicon.ico?v=8.3',
    icon: [
      { url: '/favicon-16x16.png?v=8.3', type: 'image/png', sizes: '16x16' },
      { url: '/favicon-32x32.png?v=8.3', type: 'image/png', sizes: '32x32' },
      { url: '/favicon.png?v=8.3', type: 'image/png', sizes: '64x64' }
    ],
    apple: [{ url: '/apple-touch-icon.png?v=8.3', sizes: '180x180' }]
  },
  appleWebApp: {
    capable: true,
    title: 'garaggio.art',
    statusBarStyle: 'black'
  },
  alternates: {
    types: {
      'application/rss+xml': [
        {
          url: '/feed',
          title: config.name
        }
      ]
    }
  },
  openGraph: {
    type: 'website',
    siteName: config.name,
    title: config.name,
    description: config.description
  },
  twitter: {
    card: 'summary',
    creator: config.twitter ? `@${config.twitter}` : undefined,
    title: config.name,
    description: config.description
  },
  other: {
    'mobile-web-app-capable': 'yes'
  }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // niente zoom con le dita sul telefono
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  // il blu della barra in alto, anche per la barra del browser sul telefono
  themeColor: '#0a1a9e'
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang='it' suppressHydrationWarning>
      <head>
        {/* Il contenuto della pagina compare quando le immagini in vista
            sono pronte (components/NotionPage.tsx toglie "g-wait"), con
            una dissolvenza. Al massimo 1,5 s: poi compare comunque, anche se
            il JavaScript non parte. Senza JavaScript non si nasconde nulla. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "document.documentElement.classList.add('g-wait');setTimeout(function(){document.documentElement.classList.remove('g-wait')},1500)"
          }}
        />
      </head>
      <body>
        <Providers>{children}</Providers>
        {/* Statistiche delle visite di Vercel: senza cookie, si leggono
            nella scheda Analytics del progetto su vercel.com */}
        <Analytics />
      </body>
    </html>
  )
}
