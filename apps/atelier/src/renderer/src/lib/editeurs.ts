import { useEffect, useState } from 'react'
import type { Editor } from '../../../shared/types'
import { defaultEditor } from '../../../shared/editeurs'

/**
 * Les éditeurs de la machine et celui qu'on ouvre d'office.
 *
 * Lus une fois : la liste ne bouge pas pendant une session, et le défaut ne
 * change que par les réglages, qui passent par `choisirDefaut`. Tous les menus
 * « Ouvrir » — ⌘K, l'en-tête d'un ticket, un chemin, le diff — lisent ici, pour
 * proposer le même éditeur au même endroit.
 */
export type Editors = { editors: Editor[]; defaultEditor: Editor | null; others: Editor[] }

let cache: Promise<{ editors: Editor[]; chosenId: string }> | null = null
const subscribers = new Set<() => void>()

function loadEditors(): Promise<{ editors: Editor[]; chosenId: string }> {
  cache ??= Promise.all([window.atelier.editors(), window.atelier.defaultEditor()]).then(([editors, chosenId]) => ({
    editors,
    chosenId,
  }))
  return cache
}

function toEditors(editors: Editor[], chosenId: string): Editors {
  const chosen = defaultEditor(editors, chosenId)
  return { editors, defaultEditor: chosen, others: editors.filter((e) => e !== chosen) }
}

export function useEditors(): Editors {
  const [e, setE] = useState<Editors>({ editors: [], defaultEditor: null, others: [] })
  useEffect(() => {
    let alive = true
    const refresh = (): void => {
      void loadEditors().then(({ editors, chosenId }) => alive && setE(toEditors(editors, chosenId)))
    }
    refresh()
    subscribers.add(refresh)
    return () => {
      alive = false
      subscribers.delete(refresh)
    }
  }, [])
  return e
}

export async function setDefaultEditor(id: string): Promise<void> {
  await window.atelier.setDefaultEditor(id)
  const { editors } = await loadEditors()
  cache = Promise.resolve({ editors, chosenId: id })
  subscribers.forEach((f) => f())
}

/** Ouvrir `fichier` à `ligne` dans l'éditeur par défaut (le fichier seul s'il ne sait pas). */
export async function openAtLine(file: string, line: number): Promise<void> {
  const { editors: editors, chosenId: chosenId } = await loadEditors()
  const e = defaultEditor(editors, chosenId)
  if (e) window.atelier.openAtLine(file, line, e.path)
}
