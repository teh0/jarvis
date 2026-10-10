import { useEffect, useState } from 'react'
import type { Editor } from '../../../shared/types'
import { editeurParDefaut } from '../../../shared/editeurs'

/**
 * Les éditeurs de la machine et celui qu'on ouvre d'office.
 *
 * Lus une fois : la liste ne bouge pas pendant une session, et le défaut ne
 * change que par les réglages, qui passent par `choisirDefaut`. Tous les menus
 * « Ouvrir » — ⌘K, l'en-tête d'un ticket, un chemin, le diff — lisent ici, pour
 * proposer le même éditeur au même endroit.
 */
export type Editeurs = { liste: Editor[]; defaut: Editor | null; autres: Editor[] }

let cache: Promise<{ liste: Editor[]; choisi: string }> | null = null
const abonnes = new Set<() => void>()

function charger(): Promise<{ liste: Editor[]; choisi: string }> {
  cache ??= Promise.all([window.atelier.editors(), window.atelier.editeurDefaut()]).then(([liste, choisi]) => ({
    liste,
    choisi,
  }))
  return cache
}

function former(liste: Editor[], choisi: string): Editeurs {
  const defaut = editeurParDefaut(liste, choisi)
  return { liste, defaut, autres: liste.filter((e) => e !== defaut) }
}

export function useEditeurs(): Editeurs {
  const [e, setE] = useState<Editeurs>({ liste: [], defaut: null, autres: [] })
  useEffect(() => {
    let vif = true
    const lire = (): void => {
      void charger().then(({ liste, choisi }) => vif && setE(former(liste, choisi)))
    }
    lire()
    abonnes.add(lire)
    return () => {
      vif = false
      abonnes.delete(lire)
    }
  }, [])
  return e
}

export async function choisirDefaut(id: string): Promise<void> {
  await window.atelier.setEditeurDefaut(id)
  const { liste } = await charger()
  cache = Promise.resolve({ liste, choisi: id })
  abonnes.forEach((f) => f())
}

/** Ouvrir `fichier` à `ligne` dans l'éditeur par défaut (le fichier seul s'il ne sait pas). */
export async function ouvrirALaLigne(fichier: string, ligne: number): Promise<void> {
  const { liste, choisi } = await charger()
  const e = editeurParDefaut(liste, choisi)
  if (e) window.atelier.openAtLine(fichier, ligne, e.path)
}
