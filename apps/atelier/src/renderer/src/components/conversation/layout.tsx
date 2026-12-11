// The thread's layout: Discord's (faces, names, everything on the left) or a classic AI chat's (your words in a bubble
// on the right, mine across a centred column, no faces) — one choice for every conversation, kept on this machine.
import { createContext, useContext, useSyncExternalStore } from 'react'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { Chat } from '@/components/ui/icons'

const KEY = 'jarvis.chatLayout'

let classic = ((): boolean => {
  try {
    return localStorage.getItem(KEY) === 'classic'
  } catch {
    return false
  }
})()
const watchers = new Set<() => void>()
const watch = (changed: () => void): (() => void) => {
  watchers.add(changed)
  return () => void watchers.delete(changed)
}

/** Whether the classic layout is on (Theo, 2026-12-11: « tester une alternative au chat de Discord… plus classique »). */
export function useClassicLayout(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(watch, () => classic)
  return [
    on,
    (next) => {
      classic = next
      try {
        localStorage.setItem(KEY, next ? 'classic' : 'discord')
      } catch {
        /* private window: not remembered */
      }
      for (const changed of watchers) changed()
    },
  ]
}

/** The layout the thread is drawn in, for its lines (stream.tsx). */
export const Classic = createContext(false)
export const useClassic = (): boolean => useContext(Classic)

/** The writing bar's glyph that switches the layout. */
export function LayoutToggle(): React.JSX.Element {
  const [on, setOn] = useClassicLayout()
  return (
    <Tooltip label={t('conversation.layout.toggle')}>
      <Button variant="quiet" size="icon-sm" type="button" aria-pressed={on} aria-label={t('conversation.layout.toggle')} onClick={() => setOn(!on)} className={on ? 'bg-selected text-default' : undefined}>
        <Chat />
      </Button>
    </Tooltip>
  )
}
