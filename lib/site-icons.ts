// La cartella del sito è public/icons/cartella.png. Se in Notion c'è ancora
// un'icona caricata con lo stesso nome (cartella.png), si usa sempre il file
// del sito: per cambiarla basta sostituire quel file, non serve ricaricarla
// in Notion. Le misure di ogni uso sono nel CSS, calcolate su un'immagine
// ritagliata stretta attorno alla cartella, con solo il margine dell'ombra.
export const folderIcon = '/icons/cartella.png'

const isFolder = (url: string) => {
  let name = url.split(/[?#]/)[0] ?? ''
  try {
    name = decodeURIComponent(name)
  } catch {
    // indirizzo non decodificabile: lo si legge così com'è
  }
  return /(^|[/:])cartella\.png$/i.test(name)
}

export const siteIcon = <T extends string | undefined>(url: T): T | string =>
  url && isFolder(url) ? folderIcon : url
