// What is at work right now, above the box: what the thread does not already show — the faces and the sentence, the way back.
import { useEffect, useState, type RefObject } from 'react'
import { cn } from 'cn'
import type { ChatState } from '../../../../shared/chat'
import { formatDuration } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { useNow } from '@/lib/useNow'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { ArrowDown, ArrowUp } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { stillMotion } from '@/components/ui/scene'
import { tradeOf } from '@/components/conversation/members'
import type { Role } from '@/components/conversation/roles'
import { agentState, agentWorking } from '@/components/conversation/agentModel'
import { workOf, type Work } from '@/components/conversation/workModel'
import '@/components/ui/shimmer.css'
import './working.css'

/** Where a row of the thread stands against its view: in it, above, below, or not drawn. */
type Where = 'in' | 'above' | 'below' | 'gone'
const NONE: ReadonlyMap<string, Where> = new Map()

/**
 * Where the thread's live rows stand (`data-live`: an agent at work, a call running), with one IntersectionObserver
 * on the scroller — nothing measured on scroll, nothing at rest. Set again when what runs changes or an item comes.
 */
function useWhere(scroller: RefObject<HTMLElement | null> | undefined, ids: string[], rev: number): ReadonlyMap<string, Where> {
  const key = ids.join('\n')
  const [where, setWhere] = useState(NONE)
  useEffect(() => {
    const root = scroller?.current
    if (!root || !key) {
      setWhere(NONE)
      return
    }
    const found = new Map<string, Where>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = e.target instanceof HTMLElement ? e.target.dataset.live : undefined
          if (id) found.set(id, e.isIntersecting ? 'in' : e.boundingClientRect.top < (e.rootBounds?.top ?? 0) ? 'above' : 'below')
        }
        setWhere(new Map(found))
      },
      { root },
    )
    for (const id of key.split('\n')) {
      const row = root.querySelector(`[data-live="${CSS.escape(id)}"]`)
      if (row) io.observe(row)
      else found.set(id, 'gone')
    }
    setWhere(new Map(found))
    return () => io.disconnect()
  }, [scroller, key, rev])
  return where
}

/**
 * What is at work, just above the box (langage.md, 'La conversation') — only what the thread does not show on screen
 * (Theo, 2026-11-19: « ça fait doublon »): an agent's row in view, the line says nothing of it; scrolled away, it says
 * it in one sentence with its faces and its time, and a click (or Enter) goes back to its row. My own work: the small
 * picture of it, my sentence, the call's target when its row is out of view. On the scene's ground, a band of 44 px
 * that stays at rest so the box never moves. Nothing while a question waits. `scroller`: the thread's, to know what
 * it shows; `team`: the team view, whose strip already shows the agents at work.
 */
export function WorkingLine({ s, cwd = '', voice = '', hidden = false, scroller, team = false }: { s: ChatState; cwd?: string; /** a subagent's thread: whose work it is ('le Chercheur') */ voice?: string; hidden?: boolean; scroller?: RefObject<HTMLElement | null>; team?: boolean }): React.JSX.Element {
  const agents = voice ? [] : [...s.agents.values()].filter(agentWorking)
  const ids = [...agents.map((a) => a.call.id), ...[...s.calls.values()].filter((c) => c.status === 'running').map((c) => c.id)]
  const where = useWhere(scroller, hidden ? [] : ids, s.items.length)
  // Not yet measured, a row is taken as seen: the line never flashes a reminder before the observer answers.
  const seen = (id: string): boolean => (team && agents.some((a) => a.call.id === id)) || where.get(id) === 'in' || (!!scroller && !where.has(id))
  const work = hidden ? null : workOf(s, cwd, voice, seen)
  // How long: the agents said, the longest at work; else the turn, from the words that began it.
  const since = !voice && s.busy ? s.items.findLast((i) => i.kind === 'you')?.at : undefined
  // Waiting on what runs in the background: since the oldest of it began.
  const waited = work?.kind === 'background' ? Math.min(...s.background.map((b) => b.since)) : 0
  const now = useNow(!!since || work?.kind === 'agents' || !!waited)
  const elapsed = work?.kind === 'agents' ? Math.max(...work.agents.map((a) => agentState(a, now).elapsed)) : waited ? now - waited : since ? now - Date.parse(since) : 0
  // The way back to the row: up or down, when it is drawn.
  const back = work?.ids.find((id) => where.get(id) === 'above' || where.get(id) === 'below')
  const toRow = (): void => {
    const row = back ? scroller?.current?.querySelector(`[data-live="${CSS.escape(back)}"]`) : null
    row?.scrollIntoView({ block: 'center', behavior: stillMotion() ? 'auto' : 'smooth' })
  }
  const Arrow = back && where.get(back) === 'above' ? ArrowUp : ArrowDown
  const body = work && (
    <>
      <span key={work.kind} className="working-art" aria-hidden>
        <WorkArt work={work} />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm">
        <span key={work.said} className="working-swap shimmer-text">
          {work.said}
        </span>
        {work.detail && (
          <span key={work.detail} className="working-swap ml-2 font-mono text-xs text-faint">
            {work.detail}
          </span>
        )}
      </span>
      {elapsed >= 1000 && <span className="shrink-0 text-xs text-faint tabular-nums">{formatDuration(elapsed)}</span>}
      {back && <Arrow aria-hidden className="working-back size-3.5 shrink-0 text-faint" />}
    </>
  )
  return (
    <div className="working-band flex h-11 shrink-0 items-center px-4" data-on={work ? '' : undefined} role="status">
      {work &&
        (back ? (
          <Pressable onClick={toRow} title={t('conversation.working.back')} className="working-line group/back -mx-2 flex h-9 w-full min-w-0 items-center gap-3 rounded-control px-2 text-left hover:bg-hover">
            {body}
          </Pressable>
        ) : (
          <div className="working-line flex w-full min-w-0 items-center gap-3">{body}</div>
        ))}
    </div>
  )
}

/** The agents said, as small round chips stacked from the left — the icon of each one's trade —, the first breathing; three at most, then their count. */
function Faces({ roles }: { roles: Role[] }): React.JSX.Element {
  const more = roles.length - 3
  return (
    <span className="working-faces">
      {roles.slice(0, 3).map((role, k) => {
        const Icon = tradeOf(role)
        return (
          <span key={k} className={cn('relative', k === 0 && 'working-breath')} style={{ zIndex: 3 - k }}>
            <span className="working-chip">
              <Icon className="size-3" />
            </span>
          </span>
        )
      })}
      {more > 0 && <span className="working-chip text-xs tabular-nums">+{more}</span>}
    </span>
  )
}

/** A line of the pictures: a rounded bar of the paper's ink. */
const Bar = ({ x, y, w, k = 0, className = 'wa-line' }: { x: number; y: number; w: number; /** its turn, for what comes one line after the other */ k?: number; className?: string }): React.JSX.Element => (
  <rect className={className} x={x} y={y} width={w} height="2" rx="1" style={{ '--k': k } as React.CSSProperties} />
)

/** The picture of a work, drawn in the app's inks in a 40 × 28 box, one touch of accent at most; still on its telling moment under reduced motion. */
function WorkArt({ work }: { work: Work }): React.JSX.Element {
  if (work.kind === 'thinking' || work.kind === 'tools' || work.kind === 'background')
    return (
      <span className="working-breath">
        <JarvisMark size={22} working />
      </span>
    )
  if (work.kind === 'agents') return <Faces roles={work.roles} />
  return (
    <svg viewBox="0 0 40 28" width="40" height="28">
      {work.kind === 'read' && (
        // The sheet, its lines read one after the other under the band.
        <>
          <rect className="wa-paper" x="11" y="3" width="18" height="22" rx="2" />
          <rect className="wa-band" x="12.5" y="5.5" width="15" height="4" rx="1" />
          {[13, 9, 11, 7, 12].map((w, k) => (
            <Bar key={k} x={14} y={6.5 + k * 3.6} w={w} />
          ))}
        </>
      )}
      {work.kind === 'search' && (
        // Lines of code, and the lens passing over them.
        <>
          {[22, 16, 24, 12].map((w, k) => (
            <Bar key={k} x={7} y={7 + k * 4.5} w={w} />
          ))}
          <g className="wa-lens">
            <circle className="wa-glass" cx="12" cy="13" r="5" />
            <path className="wa-handle" d="M15.6 16.6l3.6 3.6" />
          </g>
        </>
      )}
      {work.kind === 'edit' && (
        // Lines already there, and the one being written, its caret at its end.
        <>
          {[20, 14, 24].map((w, k) => (
            <Bar key={k} x={7} y={6 + k * 4.5} w={w} />
          ))}
          <g className="wa-typing">
            <Bar x={7} y={19.5} w={22} className="wa-line wa-strong" />
          </g>
          <rect className="wa-caret" x="7" y="18" width="1.6" height="5" rx="0.6" />
        </>
      )}
      {work.kind === 'bash' && (
        // The terminal: its prompt, its lines going up.
        <>
          <rect className="wa-well" x="5" y="3" width="30" height="22" rx="2" />
          <svg x="5" y="3" width="30" height="22" overflow="hidden">
            <g className="wa-scroll">
              {[16, 10, 20, 13, 18, 8, 16, 10, 20, 13].map((w, k) => (
                <Bar key={k} x={7} y={4 + k * 4} w={w} className={k % 5 === 0 ? 'wa-line wa-strong' : 'wa-line'} />
              ))}
            </g>
          </svg>
          <path className="wa-prompt" d="M8 19.5l2 1.5-2 1.5" />
        </>
      )}
      {work.kind === 'web' && (
        // The globe turning.
        <>
          <circle className="wa-glass" cx="20" cy="14" r="9" />
          <path className="wa-handle" d="M11 14h18" />
          <ellipse className="wa-meridian" cx="20" cy="14" rx="4.5" ry="9" />
        </>
      )}
      {work.kind === 'writing' && (
        // My bubble, its lines written one after the other.
        <>
          <rect className="wa-paper" x="5" y="4" width="30" height="20" rx="3" />
          {[20, 24, 12].map((w, k) => (
            <Bar key={k} x={9} y={8.5 + k * 4.5} w={w} k={k} className="wa-line wa-write" />
          ))}
        </>
      )}
    </svg>
  )
}
