// What is written in a conversation's box, kept per conversation; what a question waiting holds, kept per question.
import { useEffect, useState } from 'react'
import type { Pasted } from './composer'

/**
 * What you started writing in a conversation, kept while you go elsewhere (Theo, 2026-10-21: switching to another
 * screen must not lose the message): per conversation, its text and files kept across a reload too, its images
 * (too heavy to store) while Jarvis stays open.
 */
type Draft = { text: string; images: Pasted[]; files: { name: string; path: string }[] }
const DRAFTS = 'jarvis.drafts'
const drafts = new Map<string, Draft>()
const storedDrafts = (): Record<string, Omit<Draft, 'images'>> => {
  try {
    return JSON.parse(localStorage.getItem(DRAFTS) ?? '{}') as Record<string, Omit<Draft, 'images'>>
  } catch {
    return {}
  }
}
export const draftOf = (key: string): Draft | null => {
  const stored = storedDrafts()[key]
  return drafts.get(key) ?? (stored ? { ...stored, images: [] } : null)
}
export const keepDraft = (key: string, d: Draft): void => {
  const empty = d.text.trim() === '' && d.images.length === 0 && d.files.length === 0
  if (empty) drafts.delete(key)
  else drafts.set(key, d)
  try {
    const all = storedDrafts()
    if (empty || (d.text.trim() === '' && d.files.length === 0)) delete all[key]
    else all[key] = { text: d.text, files: d.files }
    localStorage.setItem(DRAFTS, JSON.stringify(all))
  } catch {
    /* private window: kept while Jarvis stays open */
  }
}

/** A conversation's box written in before it shows (a point left for later, talked about), unless already written in. */
export const seedDraft = (key: string, text: string): void => {
  if (!draftOf(key)?.text.trim()) keepDraft(key, { text, images: [], files: [] })
}

// ── A question waiting ─────────────────────────────────────────────────────

/**
 * What you started answering a question with — the question of its round you were on, the answers given before it,
 * the rows picked, the words, links and files in its field —, kept while you go to another conversation (Theo,
 * 2026-11-21: « je perds mon message que j'avais commencé à taper ») and while a round goes back to a question: by the
 * question's id, while Jarvis stays open; dropped once it is answered or closed (`dropHeld`).
 */
const held = new Map<string, unknown>()

/** `useState`, its value kept under `key` and read back when it is drawn again; no key, not kept (a sample's). */
export function useHeld<T>(key: string, initial: T | (() => T)): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => (key && held.has(key) ? (held.get(key) as T) : typeof initial === 'function' ? (initial as () => T)() : initial))
  useEffect(() => {
    if (key) held.set(key, value)
  }, [key, value])
  return [value, setValue]
}

/** A question answered or closed: what it held goes with it. */
export const dropHeld = (qid: string): void => {
  for (const key of [...held.keys()]) if (key.startsWith(`${qid}:`)) held.delete(key)
}
