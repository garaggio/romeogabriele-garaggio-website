import { isAllowed, siteFileUrl } from '@/lib/site-file'

// Pulsante "Scarica" dei file caricati in Notion (vedi components/NotionPage.tsx).
// I link di Notion aprono il file in una scheda e non accettano parametri per
// forzare il download: qui lo prendiamo da Notion e lo consegniamo al browser
// come "allegato", così parte il download con il nome giusto.
//
// Sicurezza: si scaricano SOLO i file delle pagine Notion di questo sito.
// Dal link arriva solo il blocco di Notion ("id="): controlliamo che sia
// dello spazio Notion del sito, sotto la home, e chiediamo a Notion l'indirizzo del suo file.
// L'indirizzo scritto nel link non viene mai usato. Così nessuno può far
// scaricare da garaggio.art un file suo (anche dannoso, caricato sul proprio
// Notion): per Meta, Google e gli antivirus sarebbe un file del sito, e il
// dominio finirebbe tra quelli pericolosi.
//
// Così è anche sempre un indirizzo nuovo: quelli dei file di Notion scadono
// ogni giorno, e la pagina può averne uno vecchio (era pronta da ore, o è
// rimasta aperta a lungo). Se il file non arriva, mai una risposta che il
// browser salverebbe come file rovinato: una pagina che lo spiega.

// Il file passa dal sito in streaming (un pezzo alla volta): per Vercel le
// risposte in streaming non hanno il limite di 4,5 MB, quindi passano anche
// gli originali grandi delle foto (prima si apriva Notion in una scheda).

// Next.js intercetta fetch e duplica la risposta: chiudere una delle due
// copie non finisce mai (resterebbe appeso). Le risposte scartate si chiudono
// senza aspettare; e niente cache di Next per i file.
const get = (url: URL) =>
  fetch(url, { redirect: 'follow', cache: 'no-store' }).catch(() => null)
const discard = (response: Response | null | undefined) => {
  void response?.body?.cancel().catch(() => {})
}

const unavailable = () =>
  new Response(
    '<!doctype html><meta charset="utf-8"><title>File non disponibile</title>' +
      '<body style="font-family:Helvetica,Arial,sans-serif;padding:2rem">' +
      '<p>Il file non è disponibile in questo momento. Torna alla pagina, ' +
      'ricaricala e riprova.</p>',
    {
      status: 502,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    }
  )

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)

  let target: URL
  try {
    // anche un indirizzo del sito stesso: i video (/api/video?id=…)
    target = new URL(searchParams.get('url') ?? '', request.url)
  } catch {
    return new Response('Indirizzo del file non valido', { status: 400 })
  }

  const ownVideo =
    target.host === new URL(request.url).host &&
    target.pathname === '/api/video'
  if (!ownVideo && !isAllowed(target)) {
    return new Response('File non consentito', { status: 400 })
  }

  // dal link si prende solo il blocco: il file è sempre quello del sito
  const file = await siteFileUrl(target.searchParams.get('id') ?? '')
  if (!file) {
    return new Response('File non consentito', { status: 400 })
  }
  // il nome del file: quello scritto nel link di Notion, non quello firmato
  const linkedName = target.pathname.split('/').pop()
  target = file

  const upstream = await get(target)
  if (!upstream?.ok || !upstream.body) {
    discard(upstream)
    return unavailable()
  }

  // se Notion manda il file compresso (gzip…), fetch lo decomprime: la misura
  // dichiarata è quella compressa e non va ripetuta, sennò il file arriva
  // tagliato
  const encoded = !!upstream.headers.get('content-encoding')
  const size = encoded ? 0 : Number(upstream.headers.get('content-length') ?? 0)

  const fallbackName = decodeURIComponent(
    target.pathname.split('/').pop() || linkedName || 'file'
  )
  const name = (searchParams.get('name') || fallbackName)
    .replaceAll(/[\r\n"\\/]/g, '')
    .slice(0, 200)
  const asciiName = name.replaceAll(/[^\x20-\x7e]/g, '_')

  const headers = new Headers({
    'Content-Type':
      upstream.headers.get('content-type') ?? 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff'
  })
  // la misura solo per i file piccoli: sopra i 4 MB la risposta deve restare
  // in streaming anche per Vercel (vedi sopra)
  if (size && size <= 4 * 1024 * 1024) {
    headers.set('Content-Length', String(size))
  }

  return new Response(upstream.body, { headers })
}
