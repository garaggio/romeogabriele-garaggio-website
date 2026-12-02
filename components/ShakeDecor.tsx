'use client'

import * as React from 'react'

// Grafiche che sembrano comandi ma non fanno nulla: premute (mouse o dito)
// tremano, come una finestra del Mac quando una cosa non si può fare. Niente
// manina né effetti al passaggio: solo il tremolio, e solo quando si preme.
// - pallini rosso/giallo/verde nella barra in alto: tremano i pallini
// - pallini delle finestre (Indice, Raccoglitore, televisore) e ✕ ⌀ della
//   finestra Anteprima: trema la finestra intera (e il link non si apre)
// - elementi con data-g-shake (notifiche senza link, tasti finti del
//   telefono): trema l'elemento, o il contenitore indicato nel valore

// le notifiche tremano un po' meno
const softKeyframes: Keyframe[] = [
  { translate: '0' },
  { translate: '-4px' },
  { translate: '4px' },
  { translate: '-3px' },
  { translate: '3px' },
  { translate: '-1px' },
  { translate: '0' }
]

const keyframes: Keyframe[] = [
  { translate: '0' },
  { translate: '-7px' },
  { translate: '7px' },
  { translate: '-5px' },
  { translate: '5px' },
  { translate: '-2px' },
  { translate: '0' }
]

// Trema un elemento o, con pseudo, il suo ::before: per quello una classe con
// l'animazione in CSS (styles/global.css), che funziona su ogni browser
function shake(el: Element, pseudo?: boolean) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (pseudo) {
    el.classList.remove('g-shake-before')
    // ricomincia anche se si preme di nuovo mentre trema
    void (el as HTMLElement).offsetWidth
    el.classList.add('g-shake-before')
    setTimeout(() => el.classList.remove('g-shake-before'), 450)
    return
  }
  // translate (non transform): non tocca le altre trasformazioni
  const soft = el.hasAttribute('data-g-shake-soft')
  el.animate(soft ? softKeyframes : keyframes, {
    duration: 420,
    easing: 'ease-in-out'
  })
}

type Box = { left: number; top: number; right: number; bottom: number }
const px = (v: string) => Number.parseFloat(v) || 0
// un po' di margine attorno, per il dito
const inside = (x: number, y: number, b: Box, pad = 4) =>
  x >= b.left - pad &&
  x <= b.right + pad &&
  y >= b.top - pad &&
  y <= b.bottom + pad

// pallini della barra in alto (.notion-nav-header::before, con le ombre)
function navDots(header: Element): Box | null {
  const cs = getComputedStyle(header, '::before')
  if (cs.display === 'none' || cs.content === 'none') return null
  // è il primo elemento della barra: parte dal bordo sinistro
  const r = header.getBoundingClientRect()
  const own = getComputedStyle(header)
  const w = px(cs.width)
  const h = px(cs.height)
  const left =
    r.left + px(own.borderLeftWidth) + px(own.paddingLeft) + px(cs.marginLeft)
  const shadow = Math.max(
    0,
    ...[...cs.boxShadow.matchAll(/(-?[\d.]+)px\s+-?[\d.]+px/g)].map((m) =>
      Number(m[1])
    )
  )
  const mid = r.top + r.height / 2
  return {
    left,
    right: left + w + shadow,
    top: mid - h / 2,
    bottom: mid + h / 2
  }
}

// barra dell'Indice: i tre pallini a sinistra
function tocDots(toc: Element): Box {
  const r = toc.getBoundingClientRect()
  const cs = getComputedStyle(toc)
  const left = r.left + px(cs.borderLeftWidth) + px(cs.paddingLeft)
  const top = r.top + px(cs.borderTopWidth) + px(cs.paddingTop)
  return { left: left + 12, right: left + 79, top: top + 12, bottom: top + 34 }
}

// ✕ e ⌀ della finestra Anteprima (a.notion-bookmark::before)
function bookmarkButtons(link: Element): Box | null {
  const cs = getComputedStyle(link, '::before')
  if (cs.display === 'none' || cs.content === 'none') return null
  const r = link.getBoundingClientRect()
  const own = getComputedStyle(link)
  const left = r.left + px(own.borderLeftWidth) + px(own.paddingLeft)
  const top = r.top + px(own.borderTopWidth) + px(own.paddingTop)
  return {
    left,
    right: left + px(cs.width),
    top,
    bottom: top + px(cs.height)
  }
}

// cosa trema per un tocco nel punto (x, y), se tocca una grafica finta
function findShake(
  target: Element,
  x: number,
  y: number
): { el: Element; pseudo?: boolean } | null {
  const marked = target.closest('[data-g-shake]')
  if (marked) {
    const outer = marked.getAttribute('data-g-shake')
    return { el: (outer && marked.closest(outer)) || marked }
  }
  const bookmark = target.closest('a.notion-bookmark')
  if (bookmark) {
    const box = bookmarkButtons(bookmark)
    return box && inside(x, y, box, 2) ? { el: bookmark } : null
  }
  const toc = target.closest('.notion-table-of-contents')
  if (toc && inside(x, y, tocDots(toc))) return { el: toc }
  const header = target.closest('.notion-nav-header')
  if (header) {
    const box = navDots(header)
    return box && inside(x, y, box) ? { el: header, pseudo: true } : null
  }
  return null
}

export function ShakeDecor() {
  React.useEffect(() => {
    // Il tremolio parte al rilascio del tocco o del clic (pointerup): Safari
    // su iPhone non manda il "click" per i tocchi su grafiche che non sono
    // pulsanti. Se il dito si è spostato (scorrimento) non trema.
    let downX = 0
    let downY = 0
    const onDown = (event: PointerEvent) => {
      downX = event.clientX
      downY = event.clientY
    }
    const onUp = (event: PointerEvent) => {
      if (event.button > 0) return
      if (Math.hypot(event.clientX - downX, event.clientY - downY) > 10) return
      if (!(event.target instanceof Element)) return
      const hit = findShake(event.target, event.clientX, event.clientY)
      if (hit) shake(hit.el, hit.pseudo)
    }
    // ✕ e ⌀ dell'Anteprima sono dentro il link: lì il clic non lo apre
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return
      const bookmark = event.target.closest('a.notion-bookmark')
      if (!bookmark) return
      const box = bookmarkButtons(bookmark)
      if (box && inside(event.clientX, event.clientY, box, 2)) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('pointerup', onUp, true)
    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('pointerup', onUp, true)
      document.removeEventListener('click', onClick, true)
    }
  }, [])

  return null
}
