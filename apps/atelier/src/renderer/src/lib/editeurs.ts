import { useEffect, useState } from 'react'
import type { Editor } from '../../../shared/types'
import { defaultEditor } from '../../../shared/editeurs'

/**
 * The machine's editors and the one opened by default.
 *
 * Read once: the list doesn't move during a session, and the default only
 * changes through settings, which go through `setDefaultEditor`. Every
 * « Ouvrir » menu — ⌘K, a ticket's header, a path, the diff — reads from here,
 * to offer the same editor in the same place.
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

/** Open `file` at `line` in the default editor (just the file if it can't). */
export async function openAtLine(file: string, line: number): Promise<void> {
  const { editors, chosenId } = await loadEditors()
  const e = defaultEditor(editors, chosenId)
  if (e) window.atelier.openAtLine(file, line, e.path)
}
