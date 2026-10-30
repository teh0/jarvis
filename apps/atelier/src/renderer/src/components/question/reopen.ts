/**
 * The question waiting in a conversation, brought back as a window from elsewhere (the releases' « Voir la question »,
 * Theo, 2026-10-30: every yes goes through Jarvis): its card listens while it is shown.
 */
const openers = new Set<() => void>()

/** A question's card listens; the returned function lets go. */
export function onReopenQuestion(open: () => void): () => void {
  openers.add(open)
  return () => void openers.delete(open)
}

/** Opens the waiting question's window again; whether one was there to open. */
export function reopenQuestion(): boolean {
  for (const open of openers) open()
  return openers.size > 0
}
