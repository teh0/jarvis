/**
 * A session's keys, as Electron gives them to a page itself (`webContents.sendInputEvent`): for a page kept behind
 * another conversation, whose keys can't follow the focus of the window — the person is typing in it.
 */
export type PageKey = { type: 'keyDown' | 'keyUp' | 'char'; keyCode: string; modifiers?: ('alt' | 'control' | 'meta' | 'shift')[] }

/** CDP's names Electron spells otherwise. */
const NAMES: Record<string, string> = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', ' ': 'Space' }

/** The CDP input command, as those events; null for one they can't say (a composition). */
export function pageKeys(method: string, params: Record<string, unknown>): PageKey[] | null {
  const bits = Number(params.modifiers ?? 0)
  const modifiers = (['alt', 'control', 'meta', 'shift'] as const).filter((_, i) => bits & (1 << i))
  const withMods = (e: PageKey): PageKey => (modifiers.length ? { ...e, modifiers } : e)
  // A character Electron types: the Enter key's own name for a carriage return, as a form submits on it.
  const char = (c: string): PageKey => withMods({ type: 'char', keyCode: c === '\r' || c === '\n' ? 'Enter' : c })
  if (method === 'Input.insertText') return [...String(params.text ?? '')].map(char)
  if (method !== 'Input.dispatchKeyEvent') return null
  const key = String(params.key ?? '')
  const keyCode = NAMES[key] ?? key
  const text = String(params.text ?? '')
  if (!keyCode) return text ? [...text].map(char) : null
  switch (params.type) {
    case 'keyDown':
      // Playwright's keyDown carries the text it types: Chrome types it, Electron is told.
      return [withMods({ type: 'keyDown', keyCode }), ...[...text].map(char)]
    case 'rawKeyDown':
      return [withMods({ type: 'keyDown', keyCode })]
    case 'keyUp':
      return [withMods({ type: 'keyUp', keyCode })]
    case 'char':
      return [...text].map(char)
    default:
      return null
  }
}
