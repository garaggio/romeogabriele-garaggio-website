import * as React from 'react'

import { privacyPath } from '@/lib/privacy'

// come sul biglietto da visita: + sul rosso, − sul verde
const STRIP = ['+', '−', 'you', 'tu']
// Easter egg della striscia (copertina del disco-format youtuyoutuyou'):
// il 1° tocco mostra il nome, periodico ("youtu" si ripete fino a riempire la
// striscia e finisce con "you'"); i tocchi dopo, una per volta e in ordine,
// le frasi scritte in Notion nel callout 💬 della home (lib/strip-phrases.ts).
// Finita la lista si ricomincia dal nome. Il punto raggiunto resta nel
// browser: chi torna trova la frase successiva.
const RECORD = "youtuyoutuyou'"
const recordName = (repeats: number) => `${'youtu'.repeat(repeats)}you'`
const stepKey = 'g-strip-step'
// ogni scritta resta 2 secondi, sempre con lo stesso carattere: se è più larga
// della striscia parte da sinistra e si taglia dove la striscia finisce
const showTime = 2000

// Spostiamo la funzione Date() fuori dal render per rispettare la "React purity"
const currentYear = new Date().getFullYear()

export function FooterImpl({ phrases = [] }: { phrases?: string[] }) {
  // la scritta: 0 il nome, 1… le frasi. Resta anche mentre esce, così la
  // dissolvenza in uscita è uguale a quella in entrata
  const [shown, setShown] = React.useState(0)
  const [visible, setVisible] = React.useState(false)
  // ogni tocco riparte da capo con i 2 secondi
  const [round, setRound] = React.useState(0)
  // scritta più larga della striscia: parte da sinistra, il resto si taglia
  const [long, setLong] = React.useState(false)
  const [repeats, setRepeats] = React.useState(2)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const strip = React.useRef<HTMLButtonElement>(null)
  const next = React.useRef(0)
  React.useEffect(() => {
    const saved = Number(localStorage.getItem(stepKey))
    if (Number.isInteger(saved) && saved > 0) next.current = saved
    return () => clearTimeout(timer.current)
  }, [])

  const steps = 1 + phrases.length
  const text = shown
    ? (phrases[shown - 1] ?? recordName(repeats))
    : recordName(repeats)

  // misura la scritta appena compare
  React.useLayoutEffect(() => {
    if (!visible || !strip.current) return
    const name = strip.current.querySelector<HTMLElement>('.g-strip-text')
    if (!name) return
    const bar = strip.current.clientWidth
    const width = name.getBoundingClientRect().width
    // il nome periodico: tante ripetizioni di "youtu" quante stanno nella
    // striscia (si misura il nome stesso; se cambia, si rimisura)
    if (shown === 0) {
      const perRepeat = (width / (repeats * 5 + 4)) * 5
      const fit = Math.max(
        2,
        Math.floor((bar * 0.94 - perRepeat * 0.8) / perRepeat)
      )
      if (perRepeat > 0 && fit !== repeats) {
        setRepeats(fit)
        return
      }
    }
    setLong(width > bar * 0.96)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setVisible(false), showTime)
  }, [visible, shown, round, text, repeats])

  const reveal = () => {
    const current = next.current % steps
    next.current = current + 1
    localStorage.setItem(stepKey, String(next.current % steps))
    setShown(current)
    setVisible(true)
    setRound((n) => n + 1)
  }

  return (
    <>
      {/* striscia che accompagna lo scorrimento e si ferma sopra il footer.
          È "sticky": la tiene il browser, senza calcoli, quindi resta al suo
          posto anche quando su telefono la barra di Chrome/Safari compare e
          scompare mentre scorri */}
      <button
        type='button'
        className={`g-strip g-strip-sticky${visible ? ' is-name' : ''}${long ? ' is-long' : ''}`}
        aria-label={RECORD}
        onClick={reveal}
        ref={strip}
      >
        {/* la scritta è ripetuta in ogni colore e si vede solo il suo pezzo:
            così ogni lettera ha il colore giusto per il suo sfondo */}
        {STRIP.map((s, i) => (
          <span key={s} aria-hidden='true'>
            <span className='g-strip-label'>{s}</span>
            <span className='g-strip-name' style={{ left: `${-i * 100}%` }}>
              <span className='g-strip-text'>{text}</span>
            </span>
          </span>
        ))}
      </button>
      <span className='g-sr-only' aria-live='polite'>
        {visible ? text : ''}
      </span>

      {/* Usiamo il tag semantico <footer> invece del div generico */}
      <footer className='g-footer'>
        <div className='g-contacts'>
          <p className='g-contacts-title'>Benvenuto a bordo</p>

          <ul>
            <li>
              <a href='mailto:romeogabriele.studio@proton.me'>
                romeogabriele.studio@proton.me
              </a>
            </li>
            <li>
              <a href='tel:+393488199393'>+39 348 81 99 393</a>
            </li>
          </ul>

          <p className='g-contacts-credit'>
            © {currentYear} Romeo Gabriele · Garaggio. Sito costruito con{' '}
            <a
              href='https://github.com/transitive-bullshit/nextjs-notion-starter-kit'
              target='_blank'
              rel='noopener noreferrer'
            >
              Next.js Notion Starter Kit
            </a>{' '}
            di Travis Fischer e{' '}
            <a
              href='https://github.com/NotionX/react-notion-x'
              target='_blank'
              rel='noopener noreferrer'
            >
              react-notion-x
            </a>
          </p>

          {/* su computer accanto ai crediti, sotto i contatti; su telefono
              sotto i crediti */}
          <p className='g-contacts-privacy'>
            <a href={privacyPath}>Privacy e cookie</a>
          </p>
        </div>
      </footer>
    </>
  )
}

// React.memo ottimizza le performance evitando re-render inutili del footer
export const Footer = React.memo(FooterImpl)
