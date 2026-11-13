import { useEffect, useRef, useState } from 'react'
import type { ChatItem, ChatState } from '../../../../shared/chat'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { StateDot } from '@/components/ui/state-dot'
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
  const last = s.waiting.at(-1)
  return (
    <div className="flex shrink-0 flex-col gap-1 px-4 pb-1.5" role="status">
      {leaving.map((w) => (
        <div key={w.id} className="waiting-leave" aria-hidden>
          <WaitingRow item={w} />
        </div>
      ))}
      {s.waiting.map((w) => (
        <div key={w.id} className="stream-in">
          <WaitingRow item={w} count={s.waiting.length} onInterrupt={w === last ? onInterrupt : undefined} />
        </div>
      ))}
    </div>
  )
}

/**
 * One message waiting, on one line whatever the width: a quiet dot, its images small, its words, then « En attente »
 * (why, on hover) and, on the last one, « Interrompre ».
 */
function WaitingRow({ item, count = 1, onInterrupt }: { item: Said; count?: number; onInterrupt?: () => void }): React.JSX.Element {
  const words = item.text.replace(/\s+/g, ' ').trim()
  return (
    <div className="flex h-9 min-w-0 items-center gap-2 rounded-control border border-subtle bg-surface-high pr-1.5 pl-3">
      <StateDot state="neutral" size="md" pulse />
      {item.images.slice(0, 3).map((src) => (
        <img key={src.slice(-32)} src={src} alt="" draggable={false} className="size-6 shrink-0 rounded-sm border border-muted object-cover" />
      ))}
      {item.images.length > 3 && <span className="shrink-0 text-xs text-muted">+{item.images.length - 3}</span>}
      <span className="min-w-0 flex-1 truncate text-sm text-default">{words || t('chatView.anImage')}</span>
      <span className="shrink-0 text-xs text-muted" title={t('chatView.waiting', { count })}>
        {t('chatView.waitingLabel')}
      </span>
      {onInterrupt && (
        <Button variant="ghost" size="sm" type="button" onClick={onInterrupt} title={t('chatView.interruptToSay', { count })} className="shrink-0">
          {t('chatView.interrupt')}
        </Button>
      )}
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
