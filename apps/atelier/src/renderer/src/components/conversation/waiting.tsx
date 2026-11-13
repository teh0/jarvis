import { useEffect, useRef, useState } from 'react'
import type { ChatItem, ChatState } from '../../../../shared/chat'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import './waiting.css'

type Said = Extract<ChatItem, { kind: 'you' }>

/** How long a read message's row takes to leave (waiting.css). */
const LEAVE_MS = 220

/**
 * What you sent while I work and I haven't read yet, above the box, as ChatGPT's (Theo, 2026-11-12): one quiet row
 * each, in the order sent, its images as small thumbnails. The session has it already: I read it at my next step —
 * then it leaves here for the thread, where I read it (shared/chat.ts, `landWaiting`). Nothing when nothing waits.
 */
export function Waiting({ s, onInterrupt }: { s: ChatState; onInterrupt?: () => void }): React.JSX.Element | null {
  const leaving = useLeaving(s.waiting)
  if (s.waiting.length === 0 && leaving.length === 0) return null
  return (
    <div className="shrink-0 px-4 pb-1.5" role="status">
      <div className="flex flex-col gap-1 rounded-control border border-strong bg-surface-high p-1.5">
        {s.waiting.length > 0 && (
          <p className="flex min-w-0 flex-wrap items-center gap-x-2 px-1.5 pt-0.5 text-xs">
            <span className="font-medium text-strong">{t('chatView.waitingLabel')}</span>
            <span className="text-muted">{t('chatView.waiting', { count: s.waiting.length })}</span>
            {onInterrupt && (
              <Button variant="link" size="inline" type="button" onClick={onInterrupt} className="ml-auto text-default hover:underline">
                {t('chatView.interruptToSay', { count: s.waiting.length })}
              </Button>
            )}
          </p>
        )}
        {leaving.map((w) => (
          <div key={w.id} className="waiting-leave" aria-hidden>
            <WaitingRow item={w} />
          </div>
        ))}
        {s.waiting.map((w) => (
          <div key={w.id} className="stream-in">
            <WaitingRow item={w} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** One message waiting: its images small, then its words on one line. */
function WaitingRow({ item }: { item: Said }): React.JSX.Element {
  const words = item.text.replace(/\s+/g, ' ').trim()
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-control bg-surface-higher px-2.5 py-1.5">
      {item.images.slice(0, 3).map((src) => (
        <img key={src.slice(-32)} src={src} alt="" draggable={false} className="size-6 shrink-0 rounded-sm border border-muted object-cover" />
      ))}
      {item.images.length > 3 && <span className="shrink-0 text-xs text-muted">+{item.images.length - 3}</span>}
      <span className="min-w-0 flex-1 truncate text-sm text-default">{words || t('chatView.anImage')}</span>
    </div>
  )
}

/**
 * The rows just read, kept a moment to fold away while their message comes into the thread. None when the Mac asks
 * for less motion: they go at once.
 */
function useLeaving(waiting: Said[]): Said[] {
  const [leaving, setLeaving] = useState<Said[]>([])
  const before = useRef(waiting)
  const timers = useRef(new Set<number>())
  useEffect(() => {
    const gone = before.current.filter((w) => !waiting.includes(w))
    before.current = waiting
    if (gone.length === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setLeaving((l) => [...l, ...gone])
    const timer = window.setTimeout(() => {
      timers.current.delete(timer)
      setLeaving((l) => l.filter((w) => !gone.includes(w)))
    }, LEAVE_MS)
    timers.current.add(timer)
  }, [waiting])
  useEffect(() => () => timers.current.forEach((x) => window.clearTimeout(x)), [])
  return leaving
}
