import { useEffect, useRef, useState } from 'react'
import { holdingCall, type ChatItem, type ChatState } from '../../../../shared/chat'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { StateDot } from '@/components/ui/state-dot'
import { callWords } from './burst'
import { backgroundable } from './turnModel'
import './waiting.css'

type Said = Extract<ChatItem, { kind: 'you' }>

/** How long a read message's row takes to leave (waiting.css). */
const LEAVE_MS = 220

/**
 * What you sent while I work and I haven't read yet, above the box, as ChatGPT's (Theo, 2026-11-12): one quiet row
 * each, in the order sent, its images as small thumbnails. The session has it already: I read it at my next step —
 * then it leaves here for the thread, where I read it (shared/chat.ts, `landWaiting`). Nothing when nothing waits.
 */
export function Waiting({ s, chat }: { s: ChatState; /** the live conversation's: what it waits behind, and its ways out */ chat?: { key: string; cwd: string } }): React.JSX.Element | null {
  const leaving = useLeaving(s.waiting)
  if (s.waiting.length === 0 && leaving.length === 0) return null
  const last = s.waiting.at(-1)
  const holding = chat ? holdingCall(s) : null
  const behind = holding && chat ? callWords(holding, chat.cwd).title : undefined
  const onReadNow = chat ? () => sendNow(chat.key, s) : undefined
  const onInterrupt = chat ? () => void window.atelier.chat.stop(chat.key) : undefined
  return (
    <div className="chat-waiting flex shrink-0 flex-col gap-1 px-4 pb-1.5" role="status">
      {leaving.map((w) => (
        <div key={w.id} className="waiting-leave" aria-hidden>
          <WaitingRow item={w} />
        </div>
      ))}
      {s.waiting.map((w) => (
        <div key={w.id} className="stream-in">
          <WaitingRow item={w} count={s.waiting.length} {...(w === last && { behind, onReadNow, onInterrupt })} />
        </div>
      ))}
    </div>
  )
}

/**
 * What you sent, read now, as Claude Code's « send now » (⌘↵): the command I run goes on in the background; a subagent
 * already does; anything else — my writing, my thinking, a tool that can't be moved — is interrupted, its words kept,
 * and I answer you first.
 */
export function sendNow(key: string, s: Pick<ChatState, 'items'>): void {
  const holding = holdingCall(s)
  if (holding) return void (backgroundable(holding) ? window.atelier.chat.background(key, holding.id) : window.atelier.chat.stop(key))
  // A subagent at work, the turn's last move: main has put it in the background as your message came.
  const last = s.items.findLast((w) => w.kind !== 'thinking')
  if (last?.kind === 'agent' && last.call.status === 'running') return
  void window.atelier.chat.stop(key)
}

/**
 * One message waiting, on one line whatever the width: a quiet dot, its images small, its words, then « En attente » —
 * on the last one, behind what (the step running, in words) —, and its ways out: « Envoyer maintenant » (⌘↵ from the box), the
 * step left running in the background (Claude Code's « send now »: the tests go on, I read you now), and « Interrompre ».
 */
function WaitingRow({ item, count = 1, behind, onReadNow, onInterrupt }: { item: Said; count?: number; behind?: string; onReadNow?: () => void; onInterrupt?: () => void }): React.JSX.Element {
  const words = item.text.replace(/\s+/g, ' ').trim()
  return (
    <div className="flex h-9 min-w-0 items-center gap-2 rounded-control border border-subtle bg-surface-high pr-1.5 pl-3">
      <StateDot state="neutral" size="md" pulse />
      {item.images.slice(0, 3).map((src) => (
        <img key={src.slice(-32)} src={src} alt="" draggable={false} className="size-6 shrink-0 rounded-sm border border-muted object-cover" />
      ))}
      {item.images.length > 3 && <span className="shrink-0 text-xs text-muted">+{item.images.length - 3}</span>}
      <span className="min-w-0 flex-1 truncate text-sm text-default">{words || t('chatView.anImage')}</span>
      <span className="max-w-[45%] shrink-0 truncate text-xs text-muted" title={t('chatView.waiting', { count })}>
        {behind ? t('chatView.waitingBehind', { what: behind }) : t('chatView.waitingLabel')}
      </span>
      {onReadNow && (
        <Button variant="secondary" size="sm" type="button" onClick={onReadNow} title={behind ? t('chatView.readNowWhy', { what: behind }) : t('chatView.readNowCut')} className="shrink-0">
          {t('chatView.readNow')}
          <kbd className="font-mono text-xs text-muted">⌘↵</kbd>
        </Button>
      )}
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
