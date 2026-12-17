import { lockPageScroll } from './scroll-lock'

// Video nelle gallerie 🖼️: nella striscia il video è fermo (si vede il primo
// fotogramma, con l'icona ▶ in basso). Al clic vola al centro dello schermo
// come le foto e parte; un altro clic o tocco lo ferma e lo rimette al suo
// posto. Esc e il gesto/tasto "indietro" del telefono chiudono il video,
// senza cambiare pagina. Sotto il video:
// - la barra: si tocca o si trascina per spostarsi (tasti ← → : 5 secondi)
// - il tasto dello schermo intero, solo per i video orizzontali. Dove il
//   telefono non sa girare lo schermo da solo (iPhone) si gira il video.
// Se il telefono viene ruotato, tutto si ridispone sulla nuova misura.

// spazio sotto il video per la barra
const barRoom = 34
// tasto dello schermo intero, a destra della barra: tondo come l'icona ▶
const buttonSize = 34
const buttonGap = 14
// col dito, righe più alte
const touchRoom = 44

const iconEnter =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'
const iconExit =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'

// bordi da lasciare liberi: tacca, angoli tondi, barra in basso del telefono
const safeInsets = () => {
  const probe = document.createElement('div')
  probe.style.cssText =
    'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'
  document.body.append(probe)
  const cs = getComputedStyle(probe)
  const insets = {
    top: Number.parseFloat(cs.paddingTop) || 0,
    right: Number.parseFloat(cs.paddingRight) || 0,
    bottom: Number.parseFloat(cs.paddingBottom) || 0,
    left: Number.parseFloat(cs.paddingLeft) || 0
  }
  probe.remove()
  return insets
}

// stessi margini dello zoom delle foto (react-notion-x e Raccoglitore)
const zoomMargin = () => {
  const width = window.innerWidth
  if (width < 500) return 8
  if (width < 800) return 20
  if (width < 1280) return 30
  if (width < 1600) return 40
  if (width < 1920) return 48
  return 72
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

// c'è un video ingrandito? (le gallerie non sfogliano con ← → intanto)
export const isVideoZoomOpen = () => !!document.querySelector('.g-vzoom-video')

export function openVideoZoom(source: HTMLVideoElement) {
  if (isVideoZoomOpen()) return () => {}

  const rect = source.getBoundingClientRect()

  const touch = window.matchMedia('(pointer: coarse)').matches

  const controlsHeight = touch ? touchRoom : barRoom

  // schermo intero chiesto col tasto
  let wide = false
  // il video riempie lo schermo: col tasto, o col telefono in orizzontale
  let immersive = false
  // telefono ancora in verticale: si gira di 90° il contenuto
  let rotated = false

  // proporzioni del video (o dell'anteprima di Notion, che ha le stesse); se
  // non ci sono ancora, si correggono appena arrivano
  let natural = {
    width: source.videoWidth || rect.width,
    height: source.videoHeight || rect.height
  }
  // misura finale: il video intero, con la barra subito sotto. A schermo
  // intero usa tutto lo spazio e la barra gli sta sopra, in basso.
  const measure = () => {
    const screenW = window.innerWidth
    const screenH = window.innerHeight
    rotated = wide && touch && screenH > screenW
    immersive = wide || (touch && screenW > screenH && screenH < 500)
    const width = rotated ? screenH : screenW
    const height = rotated ? screenW : screenH
    const margin = immersive ? 0 : zoomMargin()
    const room = immersive ? 0 : controlsHeight
    const safe = immersive ? { top: 0, bottom: 0 } : safeInsets()
    const free = height - safe.top - safe.bottom - room
    const scale = Math.min(
      (width - 2 * margin) / natural.width,
      (free - 2 * margin) / natural.height
    )
    const w = natural.width * scale
    const h = natural.height * scale
    return {
      width: w,
      height: h,
      left: (width - w) / 2,
      top: safe.top + (free - h) / 2
    }
  }
  let box = measure()

  const place = (
    el: HTMLElement,
    box: Pick<DOMRect, 'top' | 'left' | 'width' | 'height'>
  ) =>
    Object.assign(el.style, {
      top: `${box.top}px`,
      left: `${box.left}px`,
      width: `${box.width}px`,
      height: `${box.height}px`
    })

  const overlay = document.createElement('div')
  overlay.className = 'g-vzoom-overlay'

  const video = document.createElement('video')
  video.className = 'g-vzoom-video'
  // senza il "#t=0.001" della striscia: si parte dall'inizio
  video.src = (source.currentSrc || source.src).split('#')[0]!
  // l'anteprima resta visibile finché non arriva il primo fotogramma
  const poster = source.poster || source.dataset.poster
  if (poster) video.poster = poster
  video.playsInline = true
  video.loop = true
  video.preload = 'auto'
  video.disablePictureInPicture = true
  video.setAttribute('playsinline', '')
  video.setAttribute(
    'controlslist',
    'nodownload noplaybackrate noremoteplayback'
  )
  video.setAttribute('aria-label', source.getAttribute('aria-label') || 'Video')
  // Animazione fluida: il video sta già nella sua misura finale e si muove
  // solo con transform (spostamento e scala), che il browser calcola sulla
  // scheda grafica senza ridisegnare la pagina a ogni fotogramma.
  const flip = (from: Pick<DOMRect, 'top' | 'left' | 'width' | 'height'>) =>
    `translate(${from.left - box.left}px, ${from.top - box.top}px) scale(${
      from.width / box.width
    }, ${from.height / box.height})`
  place(video, box)
  video.style.transform = flip(rect)

  // l'icona ▶ sparisce mentre il video è ingrandito e ricompare poco dopo
  // il suo ritorno
  const badge = source.parentElement?.querySelector('.g-gallery-play')
  badge?.classList.add('g-play-away')

  // la barra: binario sottile, parte già vista e pallino da trascinare
  const bar = document.createElement('div')
  bar.className = 'g-vzoom-bar'
  bar.tabIndex = 0
  bar.setAttribute('role', 'slider')
  bar.setAttribute('aria-label', 'Avanzamento del video')
  bar.setAttribute('aria-valuemin', '0')
  bar.innerHTML =
    '<div class="g-vzoom-rail"><div class="g-vzoom-fill"></div><div class="g-vzoom-knob"></div></div>'

  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'g-vzoom-full'
  // rotellina di attesa: finché il video non sta davvero andando (i file
  // grandi, come i .mov del telefono, impiegano qualche istante)
  const spinner = document.createElement('div')
  spinner.className = 'g-vzoom-spinner g-vzoom-waiting'
  spinner.setAttribute('aria-hidden', 'true')

  // contenitore di video, barra e tasto: è lui che si gira di 90°
  const stage = document.createElement('div')
  stage.className = 'g-vzoom-stage'

  const layout = () => {
    box = measure()
    const screenW = window.innerWidth
    const screenH = window.innerHeight
    const stageW = rotated ? screenH : screenW
    const stageH = rotated ? screenW : screenH
    Object.assign(stage.style, {
      width: `${stageW}px`,
      height: `${stageH}px`,
      transform: rotated ? `translateX(${screenW}px) rotate(90deg)` : 'none'
    })
    overlay.classList.toggle('g-vzoom-black', immersive)
    place(video, box)

    const hasButton = natural.width > natural.height
    button.hidden = !hasButton
    button.innerHTML = wide ? iconExit : iconEnter
    button.setAttribute(
      'aria-label',
      wide ? 'Esci dallo schermo intero' : 'Schermo intero'
    )

    const safe = safeInsets()
    const inset = rotated
      ? { left: safe.top, right: safe.bottom, bottom: safe.left }
      : safe
    // sul telefono la barra sta lontana dai bordi: lì il trascinamento
    // sarebbe preso per il gesto "indietro"
    const edge = touch ? 28 : 0
    const left = immersive
      ? inset.left + 28
      : Math.max(box.left, inset.left + edge)
    const right = immersive
      ? stageW - inset.right - 28
      : Math.min(box.left + box.width, stageW - inset.right - edge)
    const height = controlsHeight
    const top = immersive
      ? stageH - inset.bottom - height - 8
      : box.top + box.height
    Object.assign(bar.style, {
      top: `${top}px`,
      left: `${left}px`,
      width: `${right - left - (hasButton ? buttonSize + buttonGap : 0)}px`,
      height: `${height}px`
    })
    Object.assign(button.style, {
      top: `${top + (height - buttonSize) / 2}px`,
      left: `${right - buttonSize}px`
    })
    Object.assign(spinner.style, {
      top: `${box.top + box.height / 2}px`,
      left: `${box.left + box.width / 2}px`
    })
  }
  layout()

  stage.append(video, spinner, bar, button)
  document.body.append(overlay, stage)
  source.style.visibility = 'hidden'

  // riproduzione: con l'audio; se il browser non lo permette, senza. Se il
  // video non è ancora pronto si riprova appena può partire.
  let closing = false
  let dragging = false
  const play = () => {
    if (closing || dragging) return
    void video.play().catch((err: DOMException) => {
      if (err?.name !== 'NotAllowedError' || video.muted) return
      video.muted = true
      video.play().catch(() => {})
    })
  }
  play()
  const onCanPlay = () => {
    if (video.paused) play()
  }
  const onPlaying = () => spinner.classList.remove('g-vzoom-waiting')
  const onWaiting = () => spinner.classList.add('g-vzoom-waiting')
  // proporzioni vere appena note (se prima non lo erano)
  const onMetadata = () => {
    if (closing || !video.videoWidth || !video.videoHeight) return
    natural = { width: video.videoWidth, height: video.videoHeight }
    layout()
  }
  video.addEventListener('canplay', onCanPlay)
  video.addEventListener('playing', onPlaying)
  video.addEventListener('waiting', onWaiting)
  video.addEventListener('loadedmetadata', onMetadata)

  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      overlay.classList.add('g-vzoom-open')
      bar.classList.add('g-vzoom-open')
      button.classList.add('g-vzoom-open')
      spinner.classList.add('g-vzoom-open')
      video.style.transform = 'none'
    })
  )

  // avanzamento: aggiornato a ogni fotogramma, così la barra scorre fluida
  let frame = 0
  const paint = () => {
    const duration = video.duration
    const ratio =
      Number.isFinite(duration) && duration > 0
        ? clamp(video.currentTime / duration, 0, 1)
        : 0
    bar.style.setProperty('--p', String(ratio))
    frame = requestAnimationFrame(paint)
  }
  frame = requestAnimationFrame(paint)

  const onTime = () => {
    bar.setAttribute('aria-valuemax', String(Math.round(video.duration || 0)))
    bar.setAttribute('aria-valuenow', String(Math.round(video.currentTime)))
  }
  video.addEventListener('timeupdate', onTime)

  const seekTo = (time: number) => {
    const duration = video.duration
    if (!Number.isFinite(duration) || duration <= 0) return
    video.currentTime = clamp(time, 0, duration)
  }

  // trascinamento sulla barra: il video si ferma mentre si cerca il punto
  // e riparte al rilascio. Col video girato la barra è verticale.
  const seekFromPointer = (event: PointerEvent) => {
    const r = bar.getBoundingClientRect()
    const ratio = rotated
      ? (event.clientY - r.top) / r.height
      : (event.clientX - r.left) / r.width
    seekTo(ratio * video.duration)
  }
  bar.addEventListener('pointerdown', (event) => {
    if (closing) return
    event.preventDefault()
    dragging = true
    bar.classList.add('g-vzoom-dragging')
    bar.setPointerCapture(event.pointerId)
    video.pause()
    seekFromPointer(event)
  })
  bar.addEventListener('pointermove', (event) => {
    if (dragging) seekFromPointer(event)
  })
  const endDrag = () => {
    if (!dragging) return
    dragging = false
    bar.classList.remove('g-vzoom-dragging')
    play()
  }
  bar.addEventListener('pointerup', endDrag)
  bar.addEventListener('pointercancel', endDrag)

  const onKey = (event: KeyboardEvent) => {
    const d =
      event.key === 'ArrowRight' ? 5 : event.key === 'ArrowLeft' ? -5 : 0
    if (!d) return
    event.preventDefault()
    seekTo(video.currentTime + d)
  }
  window.addEventListener('keydown', onKey)

  // schermo intero: dove si può quello vero, girando lo schermo (Android);
  // altrove (iPhone) basta la disposizione di layout()
  const root = document.documentElement
  let ownFullscreen = false
  const leaveFullscreen = () => {
    if (!ownFullscreen) return
    ownFullscreen = false
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {})
    }
  }
  const setWide = async (next: boolean) => {
    wide = next
    layout()
    if (!next) {
      leaveFullscreen()
      return
    }
    if (!root.requestFullscreen) return
    try {
      await root.requestFullscreen({ navigationUI: 'hide' })
      ownFullscreen = true
      // chiuso, o tolto lo schermo intero, mentre si apriva
      if (closing || !wide) {
        leaveFullscreen()
        return
      }
      if (touch) {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (to: string) => Promise<void>
        }
        await orientation?.lock?.('landscape')
      }
    } catch {
      // non permesso: resta il video girato
    }
  }
  button.addEventListener('click', () => {
    if (!closing) void setWide(!wide)
  })
  // uscita dallo schermo intero con Esc o col gesto "indietro"
  const onFullscreen = () => {
    if (document.fullscreenElement || !ownFullscreen) return
    ownFullscreen = false
    wide = false
    if (!closing) layout()
  }
  document.addEventListener('fullscreenchange', onFullscreen)

  // telefono ruotato o finestra ridimensionata
  let resized = false
  let settle = 0
  const onResize = () => {
    resized = true
    if (closing) return
    layout()
    // su iPhone la misura definitiva arriva un attimo dopo la rotazione
    clearTimeout(settle)
    settle = window.setTimeout(() => {
      if (!closing) layout()
    }, 300)
  }
  window.addEventListener('resize', onResize)
  window.addEventListener('orientationchange', onResize)

  // tieni premuto sul video: niente menu (salva, apri in un'altra scheda…)
  const noMenu = (event: Event) => event.preventDefault()
  video.addEventListener('contextmenu', noMenu)

  // "indietro" (gesto o tasto del telefono, tasto del browser): chiude il
  // video invece di lasciare la pagina. Una voce in più nella cronologia,
  // allo stesso indirizzo, che il gesto consuma; se si chiude toccando la
  // si toglie (history.back)
  history.pushState({ ...history.state, gVideoZoom: true }, '')
  let fromHistory = false
  const onPopState = () => {
    fromHistory = true
    close()
  }
  window.addEventListener('popstate', onPopState)

  // la pagina resta ferma finché il video non è tornato al suo posto
  // (Esc chiude)
  const unlock = lockPageScroll(() => close())

  let finished = false
  const close = () => {
    if (closing) return
    closing = true
    video.pause()
    window.removeEventListener('popstate', onPopState)
    window.removeEventListener('keydown', onKey)
    window.removeEventListener('resize', onResize)
    window.removeEventListener('orientationchange', onResize)
    if (!fromHistory && history.state?.gVideoZoom) history.back()
    overlay.classList.remove('g-vzoom-open')
    bar.classList.remove('g-vzoom-open')
    button.classList.remove('g-vzoom-open')
    spinner.classList.remove('g-vzoom-open')
    // torna volando al suo posto; da schermo intero, o se il suo posto non è
    // più in vista dopo una rotazione, svanisce
    const to = source.getBoundingClientRect()
    const inView =
      to.width > 0 &&
      to.bottom > 0 &&
      to.top < window.innerHeight &&
      to.right > 0 &&
      to.left < window.innerWidth
    const fade = wide || !inView
    if (fade) stage.classList.add('g-vzoom-fade')
    else video.style.transform = flip(to)
    leaveFullscreen()
    const done = () => {
      if (finished) return
      finished = true
      cancelAnimationFrame(frame)
      video.removeEventListener('timeupdate', onTime)
      video.removeEventListener('canplay', onCanPlay)
      video.removeEventListener('playing', onPlaying)
      video.removeEventListener('waiting', onWaiting)
      video.removeEventListener('loadedmetadata', onMetadata)
      video.removeEventListener('contextmenu', noMenu)
      document.removeEventListener('fullscreenchange', onFullscreen)
      video.removeAttribute('src')
      video.load()
      overlay.remove()
      stage.remove()
      source.style.visibility = ''
      setTimeout(() => badge?.classList.remove('g-play-away'), 150)
      unlock()
      // la rotazione ha spostato la pagina: si torna alla galleria
      if (resized) {
        setTimeout(() => {
          const r = source.getBoundingClientRect()
          if (
            source.isConnected &&
            (r.bottom < 0 || r.top > window.innerHeight)
          ) {
            source.scrollIntoView({ block: 'center', behavior: 'instant' })
          }
        }, 350)
      }
    }
    video.addEventListener('transitionend', (event) => {
      if (event.propertyName === 'transform') done()
    })
    setTimeout(done, 400) // se l'animazione è disattivata
  }

  overlay.addEventListener('click', close)
  video.addEventListener('click', close)

  return close
}
