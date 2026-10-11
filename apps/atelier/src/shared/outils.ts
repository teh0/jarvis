/**
 * Les outils du bas de la barre d'un ticket — Simulateur, Navigateur, Figma —
 * et ce qu'il faut pour décider s'ils ont un sens et ce qu'ils ouvrent. Sans
 * React ni base : ça se teste seul.
 */

// ── Figma ───────────────────────────────────────────────────────────────────

/** Un fichier Figma lié à un projet (Réglages › Projet › Figma). */
export type FichierFigma = { id: number; project: string; name: string; link: string; added_at: string }

/** Ce que l'onglet Figma peut montrer : le lien du ticket d'abord, puis ceux du projet. */
export type ChoixFigma = { cle: string; nom: string; lien: string; source: 'ticket' | 'projet' }

/** Un lien vers un fichier, une maquette ou un prototype Figma. */
export function estLienFigma(lien: string): boolean {
  try {
    const u = new URL(lien.trim())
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
export const lienIntegre = (lien: string): string =>
  `https://www.figma.com/embed?embed_host=atelier&url=${encodeURIComponent(lien.trim())}`

/**
 * Un nom lisible tiré du lien : « Basta-App » dans
 * `figma.com/design/abc123/Basta-App?node-id=1-2` devient « Basta App ».
 */
export function nomDuLien(lien: string): string {
  try {
    const u = new URL(lien.trim())
    const morceau = u.pathname.split('/').filter(Boolean)[2]
    if (!morceau) return 'Fichier Figma'
    return decodeURIComponent(morceau).replace(/[-_]+/g, ' ').trim() || 'Fichier Figma'
  } catch {
    return 'Fichier Figma'
  }
}

/** Le lien vise-t-il un écran précis (une frame) plutôt que tout le fichier ? */
export const visUneFrame = (lien: string): boolean => /[?&]node-id=/.test(lien)

/** Les choix de l'onglet Figma, le lien du ticket en tête. */
export function choixFigma(lienTicket: string, fichiers: Pick<FichierFigma, 'id' | 'name' | 'link'>[]): ChoixFigma[] {
  const l: ChoixFigma[] = []
  if (lienTicket.trim() !== '' && estLienFigma(lienTicket))
    l.push({ cle: 'ticket', nom: 'Écran du ticket', lien: lienTicket.trim(), source: 'ticket' })
  for (const f of fichiers)
    if (!l.some((x) => x.lien === f.link)) l.push({ cle: `projet:${f.id}`, nom: f.name, lien: f.link, source: 'projet' })
  return l
}

// ── Simulateur et navigateur ────────────────────────────────────────────────

type Apercu = { url: string; titre: string }

/**
 * Un aperçu qui montre un appareil (outil `appareil`, serve-sim ou serve-emu)
 * plutôt qu'une page web (`apercu`). L'outil le nomme d'après l'appareil :
 * « Simulateur », « Android », ou le nom donné (« iPhone 16 Pro »).
 */
export function estAppareil(a: Apercu): boolean {
  return /simulat|émulat|emulat|android|iphone|ipad|pixel|galaxy/i.test(a.titre) || /serve-(sim|emu)/i.test(a.url)
}

/**
 * Le Simulateur a-t-il un sens pour ce projet ? Oui pour une app mobile (la
 * fiche dit qu'on voit sur un appareil, ou une stack mobile est reconnue), et
 * dès qu'un appareil est à l'écran.
 */
export function projetMobile(voir: string, stacks: string[], apercus: Apercu[]): boolean {
  return (
    voir === 'simulateur-ios' ||
    voir === 'emulateur-android' ||
    stacks.some((s) => /flutter|react native|expo|swift|kotlin|android|ios/i.test(s)) ||
    apercus.some(estAppareil)
  )
}

/**
 * Le Navigateur a-t-il un sens ? Pour une app qu'on voit dans un navigateur
 * (la fiche le dit, ou donne une adresse), une stack web, et dès qu'une page
 * est à l'écran.
 */
export function projetWeb(voir: string, url: string, stacks: string[], apercus: Apercu[]): boolean {
  return (
    voir === 'navigateur' ||
    url.trim() !== '' ||
    stacks.some((s) => /next|vite|react|vue|svelte|astro|remix|nuxt|angular/i.test(s)) ||
    apercus.some((a) => !estAppareil(a))
  )
}
