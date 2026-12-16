import { siteFileUrl } from '@/lib/site-file'

// Video caricati in Notion (gallerie 🖼️ e 🗂️). Notion li consegna solo con
// un link firmato che scade dopo qualche ora; le foto invece hanno un
// indirizzo fisso. Qui il video ha un indirizzo fisso del sito
// (/api/video?id=<blocco>): a ogni richiesta si chiede a Notion un link
// nuovo e si manda lì il browser. Il video non passa dal sito: arriva da
// Notion, a pezzi, come prima. Il rinvio resta in memoria per 30 minuti (i
// link di Notion valgono qualche ora). Sicurezza: vedi lib/site-file.ts.

const videoBlocks = new Set(['video'])

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('id') ?? ''
  const file = await siteFileUrl(id, videoBlocks)
  if (!file) {
    return new Response('Video non disponibile', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' }
    })
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: file.toString(),
      'Cache-Control': 'public, max-age=1800, s-maxage=1800'
    }
  })
}
