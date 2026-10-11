/**
 * Les outils du bas de la barre d'un ticket — Simulateur, Navigateur, Figma —
 * et ce qu'il faut pour décider s'ils ont un sens et ce qu'ils ouvrent. Sans
 * React ni base : ça se teste seul.
 */

// ── Figma ───────────────────────────────────────────────────────────────────

/** Un fichier Figma lié à un projet (Réglages › Projet › Figma). */
export type FigmaFile = { id: number; project: string; name: string; link: string; added_at: string }

/** Ce que l'onglet Figma peut montrer : le lien du ticket d'abord, puis ceux du projet. */
export type FigmaChoice = { key: string; name: string; link: string; source: 'ticket' | 'projet' }

/** Un lien vers un fichier, une maquette ou un prototype Figma. */
export function isFigmaLink(link: string): boolean {
  try {
    const u = new URL(link.trim())
    return (
      u.protocol === 'https:' &&
      /(^|\.)figma\.com$/.test(u.hostname) &&
      /^\/(file|design|proto|board|slides)\/[A-Za-z0-9]+/.test(u.pathname)
    )
  } catch {
    return false
  }
}

/** Le lecteur intégrable de Figma, sur un lien. */
export const embedUrl = (link: string): string =>
  `https://www.figma.com/embed?embed_host=atelier&url=${encodeURIComponent(link.trim())}`

/**
 * Un nom lisible tiré du lien : « Basta-App » dans
 * `figma.com/design/abc123/Basta-App?node-id=1-2` devient « Basta App ».
 */
export function nameFromLink(link: string): string {
  try {
    const u = new URL(link.trim())
    const segment = u.pathname.split('/').filter(Boolean)[2]
    if (!segment) return 'Fichier Figma'
    return decodeURIComponent(segment).replace(/[-_]+/g, ' ').trim() || 'Fichier Figma'
  } catch {
    return 'Fichier Figma'
  }
}

/** Le lien vise-t-il un écran précis (une frame) plutôt que tout le fichier ? */
export const targetsFrame = (link: string): boolean => /[?&]node-id=/.test(link)

/** Les choix de l'onglet Figma, le lien du ticket en tête. */
export function figmaChoices(ticketLink: string, files: Pick<FigmaFile, 'id' | 'name' | 'link'>[]): FigmaChoice[] {
  const l: FigmaChoice[] = []
  if (ticketLink.trim() !== '' && isFigmaLink(ticketLink))
    l.push({ key: 'ticket', name: 'Écran du ticket', link: ticketLink.trim(), source: 'ticket' })
  for (const f of files)
    if (!l.some((x) => x.link === f.link)) l.push({ key: `projet:${f.id}`, name: f.name, link: f.link, source: 'projet' })
  return l
}

// ── Simulateur et navigateur ────────────────────────────────────────────────

type Preview = { url: string; title: string }

/**
 * Un aperçu qui montre un appareil (outil `appareil`, serve-sim ou serve-emu)
 * plutôt qu'une page web (`apercu`). L'outil le nomme d'après l'appareil :
 * « Simulateur », « Android », ou le nom donné (« iPhone 16 Pro »).
 */
export function isDevice(a: Preview): boolean {
  return /simulat|émulat|emulat|android|iphone|ipad|pixel|galaxy/i.test(a.title) || /serve-(sim|emu)/i.test(a.url)
}

/**
 * Le Simulateur a-t-il un sens pour ce projet ? Oui pour une app mobile (la
 * fiche dit qu'on voit sur un appareil, ou une stack mobile est reconnue), et
 * dès qu'un appareil est à l'écran.
 */
export function isMobileProject(view: string, stacks: string[], previews: Preview[]): boolean {
  return (
    view === 'ios-simulator' ||
    view === 'android-emulator' ||
    stacks.some((s) => /flutter|react native|expo|swift|kotlin|android|ios/i.test(s)) ||
    previews.some(isDevice)
  )
}

/**
 * Le Navigateur a-t-il un sens ? Pour une app qu'on voit dans un navigateur
 * (la fiche le dit, ou donne une adresse), une stack web, et dès qu'une page
 * est à l'écran.
 */
export function isWebProject(view: string, url: string, stacks: string[], previews: Preview[]): boolean {
  return (
    view === 'browser' ||
    url.trim() !== '' ||
    stacks.some((s) => /next|vite|react|vue|svelte|astro|remix|nuxt|angular/i.test(s)) ||
    previews.some((a) => !isDevice(a))
  )
}
