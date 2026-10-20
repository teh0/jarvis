import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from 'cn'
import type { TrailEvent, TrailHunk } from '../../shared/trail'
import { t } from '../../shared/i18n'
import { StateIcon } from '@/components/design/state'
import { cardClass } from '@/components/ui/card'
import { useNow } from './useSessionThread'
import { formatDuration } from '../../shared/format'

/**
 * What a ticket's sessions read, write and run, as they do it (main/trail.ts): the whole trail at opening,
 * then each call the moment it lands. `fresh` is when the page opened: what comes after is played, what
 * was there before is shown still.
 */
export function useTrail(id: string): { events: TrailEvent[]; since: number } {
  const [events, setEvents] = useState<TrailEvent[]>([])
  const [since] = useState(() => Date.now())
  useEffect(() => {
    const trail = window.atelier.trail
    if (!trail || !id) return
    let alive = true
    void trail.open(id).then((all) => alive && setEvents(all))
    const off = trail.onAdd((of, fresh) => of === id && setEvents((x) => [...x, ...fresh]))
    return () => {
      alive = false
      off()
      void trail.close(id)
    }
  }, [id])
  return { events, since }
}

/** A path as the project names it. */
export const relativeTo = (cwd: string, file: string): string => (cwd && file.startsWith(`${cwd}/`) ? file.slice(cwd.length + 1) : file)

/**
 * The code as it's written (Theo, 2026-10-20: « suppression de ligne s'il supprime, réécriture s'il modifie,
 * ajout s'il crée »): the files changed, the latest first, as an editor's tabs; under them the change itself,
 * line by line — what goes turns red and folds away, what comes types itself in. It follows the file being
 * written; a tab picked holds it, « Revenir au direct » lets go.
 */
export function LiveEdits({ events, since, cwd, working, bare = false }: { events: TrailEvent[]; since: number; cwd: string; working: boolean; /** in a block that frames and names it */ bare?: boolean }): React.JSX.Element {
  // The project's own files: a subagent's report, written in Jarvis's folder, is not code.
  const edits = useMemo(() => events.filter((e) => e.kind === 'edit' && (!cwd || e.file.startsWith(`${cwd}/`))), [events, cwd])
  // The files, the one touched last first.
  const files = useMemo(() => {
    const seen = new Map<string, { file: string; plus: number; minus: number; created: boolean }>()
    for (const e of edits) {
      const was = seen.get(e.file) ?? { file: e.file, plus: 0, minus: 0, created: false }
      for (const h of e.hunks ?? []) for (const l of h.lines) l[0] === '+' ? was.plus++ : l[0] === '-' && was.minus++
      seen.delete(e.file)
      seen.set(e.file, { ...was, created: was.created || !!e.created })
    }
    return [...seen.values()].reverse().slice(0, 10)
  }, [edits])
  const [pinned, setPinned] = useState<string | null>(null)
  const current = files.find((x) => x.file === pinned) ?? files[0]
  // That file's changes, the latest on top.
  const changes = current ? edits.filter((e) => e.file === current.file).slice(-6).reverse() : []
  return (
    <div className={cn('flex min-h-0 flex-1 flex-col overflow-hidden', !bare && cardClass)}>
      <div className="flex h-9 shrink-0 items-stretch border-b">
        <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto [scrollbar-width:none]">
          {files.length === 0 && (
            <span className="flex items-center gap-2 px-3 text-note text-muted-foreground">
              {working && <StateIcon state="active" size={10} />}
              {t('ticketStory.v2.live.waitingFirst')}
            </span>
          )}
          {files.map((x) => (
            <button
              key={x.file}
              type="button"
              title={relativeTo(cwd, x.file)}
              onClick={() => setPinned(x.file === pinned ? null : x.file)}
              className={cn('flex shrink-0 items-center gap-1.5 border-r px-3 text-note', x.file === current?.file ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground')}
            >
              {x.file === files[0]?.file && working && <StateIcon state="active" size={9} />}
              <span className={cn(x.created && 'text-diff-ajout-texte')}>{x.file.split('/').pop()}</span>
              <span className="font-mono tabular-nums">
                <span className="text-diff-ajout-texte">+{x.plus}</span> <span className="text-diff-retrait-texte">−{x.minus}</span>
              </span>
            </button>
          ))}
        </div>
        {files.length > 0 &&
          (pinned ? (
            <button type="button" onClick={() => setPinned(null)} className="flex shrink-0 items-center gap-1.5 border-l px-3 text-note font-medium text-foreground hover:bg-accent">
              {working && <StateIcon state="active" size={9} />}
              {t('ticketStory.v2.live.backToLive')}
            </button>
          ) : (
            <span className="flex shrink-0 items-center gap-1.5 border-l px-3 text-note text-muted-foreground">
              {working && <StateIcon state="active" size={9} />}
              {t('ticketStory.v2.live.following')}
            </span>
          ))}
      </div>
      {current && <div className="truncate border-b px-3 py-1.5 font-mono text-micro text-muted-foreground">{relativeTo(cwd, current.file)}</div>}
      <div className="min-h-0 flex-1 overflow-auto">
        {changes.map((e, k) => (
          <Change key={`${e.at}:${k === 0 ? 'top' : k}`} event={e} play={k === 0 && e.at >= since} faded={k > 0} />
        ))}
      </div>
    </div>
  )
}

/** One change of a file: its pieces, each line numbered as in the file after it. */
function Change({ event, play, faded }: { event: TrailEvent; play: boolean; faded: boolean }): React.JSX.Element {
  return (
    <div className={cn('border-b border-border/60 py-1 font-mono text-[12px] leading-5', faded && 'opacity-55')}>
      {(event.hunks ?? []).map((h, i) => (
        <Hunk key={i} hunk={h} play={play} />
      ))}
    </div>
  )
}

function Hunk({ hunk, play }: { hunk: TrailHunk; play: boolean }): React.JSX.Element {
  let n = hunk.newStart
  let o = hunk.oldStart
  // Lines come one after the other, as typed; a long new file isn't typed to its end.
  let step = 0
  return (
    <div className="py-1">
      {hunk.lines.map((l, i) => {
        const sign = l[0]
        const text = l.slice(1)
        // The number the line has: before the change for one that goes, after it otherwise.
        const number = sign === '-' ? o++ : sign === '+' ? n++ : (o++, n++)
        const delay = sign === ' ' ? 0 : Math.min(step++, 40) * 70
        return (
          <div
            key={i}
            style={play ? { animationDelay: `${delay}ms` } : undefined}
            className={cn(
              'flex h-5 overflow-hidden whitespace-pre',
              sign === '-' && 'bg-diff-retrait-fond text-diff-retrait-texte',
              sign === '+' && 'bg-diff-ajout-fond text-foreground',
              sign === '-' && play && 'ligne-part',
              sign === '+' && play && 'ligne-vient',
              sign === '-' && !play && 'line-through opacity-60',
            )}
          >
            <span className="w-12 shrink-0 pr-3 text-right text-muted-foreground/60 select-none">{number}</span>
            <span className="w-4 shrink-0 text-muted-foreground select-none">{sign === ' ' ? '' : sign}</span>
            <span className="min-w-0 pr-3">{text || ' '}</span>
          </div>
        )
      })}
    </div>
  )
}

/**
 * The commands, as in a terminal (Theo, 2026-10-20: « un aperçu d'un terminal pour voir les commandes qui
 * sont tapées »): each one as it's typed, then the end of what it printed; the one running blinks.
 */
export function LiveTerminal({
  events,
  since,
  fill = false,
  always = false,
  bare = false,
}: {
  events: TrailEvent[]
  since: number
  /** as tall as its place, beside the code; a strip otherwise */
  fill?: boolean
  /** drawn even before a first command: its place stays put */
  always?: boolean
  /** in a block that frames and names it */
  bare?: boolean
}): React.JSX.Element | null {
  // A command's start and end share its call: one entry each, at its latest state.
  const commands = useMemo(() => {
    const byId = new Map<string, TrailEvent>()
    for (const e of events) {
      if (e.kind !== 'command') continue
      const key = e.id || `${e.at}`
      const was = byId.get(key)
      // Its end keeps what its start said: the command, what it's for, its place in the list.
      byId.set(key, was ? { ...was, state: e.state, output: e.output, command: e.command || was.command, description: e.description || was.description } : e)
    }
    return [...byId.values()].slice(-30)
  }, [events])
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Braces: scrollIntoView now returns a promise, and an effect may only return its clean-up.
    void end.current?.scrollIntoView({ block: 'end' })
  }, [commands])
  if (commands.length === 0 && !always) return null
  return (
    <div className={cn('flex flex-col overflow-hidden bg-black/85', bare ? 'min-h-0 flex-1' : cn('border border-foreground/[0.08]', fill ? 'min-h-[260px]' : 'h-[200px] shrink-0'))}>
      <div className={cn('flex h-7 shrink-0 items-center gap-2 border-b border-foreground/[0.08] px-3 text-micro text-muted-foreground', bare && 'hidden')}>
        {commands.some((c) => c.state === 'running') && <StateIcon state="active" size={9} />}
        {t('ticketStory.v2.live.terminal')}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2 font-mono text-[12px] leading-5">
        {commands.length === 0 && <div className="text-muted-foreground/60">{t('ticketStory.v2.live.noCommand')}</div>}
        {commands.map((c) => (
          <div key={c.id || c.at} className={cn('pb-2', c.at >= since && 'anim-arrive')}>
            {c.description && <div className="text-muted-foreground/60"># {c.description}</div>}
            <div className="flex gap-2 whitespace-pre-wrap break-all text-foreground">
              <span className={cn('select-none', c.state === 'failed' ? 'text-etat-danger-texte' : 'text-etat-succes')}>$</span>
              <span className="min-w-0">
                {c.command}
                {c.state === 'running' && <span className="curseur-terminal ml-1 inline-block h-3.5 w-1.5 translate-y-0.5 bg-foreground/80" />}
              </span>
            </div>
            {c.output && <div className={cn('max-h-40 overflow-hidden whitespace-pre-wrap break-all', c.state === 'failed' ? 'text-etat-danger-texte/90' : 'text-muted-foreground')}>{c.output.split('\n').slice(-8).join('\n')}</div>}
          </div>
        ))}
        <div ref={end} />
      </div>
    </div>
  )
}

/**
 * What I'm doing this very moment, in words, under the page's title (Theo, 2026-10-20: « la seule chose qui
 * bouge, c'est le terminal ; aucune explication avec des mots »): the command running and for how long,
 * the file being written or read. Only while I work; my own sentence above changes once a task.
 */
export function NowLine({ events, cwd, working }: { events: TrailEvent[]; cwd: string; working: boolean }): React.JSX.Element | null {
  const now = useNow(working)
  if (!working) return null
  // The latest thing in the project: a command that hasn't ended yet comes first.
  const running = [...events].reverse().find((e) => e.kind === 'command' && e.state === 'running' && !events.some((x) => x.kind === 'command' && x.id === e.id && x.state !== 'running'))
  const last = running ?? [...events].reverse().find((e) => e.kind !== 'command' || e.state === 'running')
  if (!last) return null
  const name = (f: string): string => relativeTo(cwd, f).split('/').pop() ?? f
  const command = (c: string): string => {
    const line = c.split('\n')[0].replace(/^cd [^&;]+(&&|;)\s*/, '').trim()
    return line.length > 70 ? `${line.slice(0, 69)}…` : line
  }
  const text =
    last.kind === 'command'
      ? t('ticketStory.v3.now.running', { what: command(last.command ?? '') })
      : last.kind === 'edit'
        ? t('ticketStory.v3.now.writing', { what: name(last.file) })
        : t('ticketStory.v3.now.reading', { what: name(last.file) })
  return (
    <p className="flex min-w-0 items-center gap-2 text-ui text-muted-foreground">
      <StateIcon state="active" size={10} />
      <span className="min-w-0 truncate font-mono text-note">{text}</span>
      <span className="shrink-0 font-mono text-note tabular-nums">· {formatDuration(now - last.at)}</span>
    </p>
  )
}

/**
 * The conversation's width with the screen (Theo, 2026-10-20: « augmente la taille du chat en fonction de
 * l'écran », then « le chat aussi fin n'aide pas à lire »): a third of it, 480 px to 680.
 */
export function useChatWidth(): number {
  const of = (): number => Math.round(Math.min(680, Math.max(480, window.innerWidth * 0.33)))
  const [w, setW] = useState(of)
  useEffect(() => {
    const on = (): void => setW(of())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return w
}

/**
 * A command's result, in words (Theo, 2026-10-20: « le terminal qui parle »): the tests counted, a build's
 * verdict, the errors found; otherwise only whether it went. The raw output stays a click away.
 */
export function outcomeOf(c: TrailEvent): { tone: 'running' | 'ok' | 'ko'; text: string } {
  if (c.state === 'running') return { tone: 'running', text: t('ticketStory.v2.director.running') }
  const out = c.output ?? ''
  const failed = c.state === 'failed'
  const n = (re: RegExp): number | null => {
    const all = [...out.matchAll(re)]
    return all.length ? Number(all[all.length - 1][1]) : null
  }
  // Gradle, XCTest, then the « N passed / N failed » most runners print (vitest, jest, pytest, cargo).
  const gradle = out.match(/(\d+) tests? completed(?:, (\d+) failed)?/)
  const xctest = out.match(/Executed (\d+) tests?, with (\d+) failures?/)
  const passed = gradle ? Number(gradle[1]) - Number(gradle[2] ?? 0) : xctest ? Number(xctest[1]) - Number(xctest[2]) : n(/(\d+) passed/g)
  const broken = gradle ? Number(gradle[2] ?? 0) : xctest ? Number(xctest[2]) : n(/(\d+) failed/g)
  if (broken) return { tone: 'ko', text: t('ticketStory.v2.director.testsFailed', { failed: broken, passed: passed ?? 0 }) }
  if (passed !== null) return { tone: failed ? 'ko' : 'ok', text: t('ticketStory.v2.director.testsPassed', { count: passed }) }
  const errors = n(/Found (\d+) errors?/g) ?? n(/(\d+) errors? generated/g)
  if (errors) return { tone: 'ko', text: t('ticketStory.v2.director.errors', { count: errors }) }
  if (/BUILD SUCCEEDED|BUILD SUCCESSFUL/.test(out) && !failed) return { tone: 'ok', text: t('ticketStory.v2.director.built') }
  if (/BUILD FAILED/.test(out)) return { tone: 'ko', text: t('ticketStory.v2.director.buildFailed') }
  return failed ? { tone: 'ko', text: t('ticketStory.v2.director.failed') } : { tone: 'ok', text: t('ticketStory.v2.director.done') }
}

/** What the director can cut to: a file being written, or a command. */
type Shot = { key: string; at: number; kind: 'edit'; file: string } | { key: string; at: number; kind: 'command'; command: TrailEvent }

/**
 * THE DIRECTOR (Theo, 2026-10-20: « on peut être plus original »): one frame instead of a code window and a
 * terminal side by side, cutting to what happens as a live director would — the file I write, the command I
 * run, its result. Under it, the shots so far; one clicked holds the frame, « Revenir au direct » lets go.
 */
export function LiveDirector({ events, since, cwd, working }: { events: TrailEvent[]; since: number; cwd: string; working: boolean }): React.JSX.Element {
  const shots = useMemo(() => {
    const list: Shot[] = []
    const commands = new Map<string, number>()
    for (const e of events) {
      if (e.kind === 'command') {
        const key = `c:${e.id || e.at}`
        const at = commands.get(key)
        if (at === undefined) {
          commands.set(key, list.length)
          list.push({ key, at: e.at, kind: 'command', command: e })
        } else {
          const was = list[at] as Extract<Shot, { kind: 'command' }>
          list[at] = { ...was, command: { ...was.command, state: e.state, output: e.output, command: e.command || was.command.command, description: e.description || was.command.description } }
        }
      } else if (e.kind === 'edit' && (!cwd || e.file.startsWith(`${cwd}/`))) {
        // A file written several times in a row is one shot: the latest.
        const last = list[list.length - 1]
        if (last?.kind === 'edit' && last.file === e.file) list[list.length - 1] = { ...last, at: e.at }
        else list.push({ key: `e:${e.file}:${e.at}`, at: e.at, kind: 'edit', file: e.file })
      }
    }
    return list.slice(-40)
  }, [events, cwd])
  const [pinned, setPinned] = useState<string | null>(null)
  const shot = shots.find((s) => s.key === pinned) ?? shots[shots.length - 1]
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!pinned) strip.current?.scrollTo({ left: strip.current.scrollWidth, behavior: 'smooth' })
  }, [shots.length, pinned])
  return (
    <div className={cn('flex min-h-0 flex-1 flex-col overflow-hidden', cardClass)}>
      <div className="relative min-h-0 flex-1">
        {!shot ? (
          <div className="flex h-full items-center justify-center gap-2 px-6 text-center text-ui text-muted-foreground">
            {working && <StateIcon state="active" size={10} />}
            {t('ticketStory.v2.director.empty')}
          </div>
        ) : (
          <div key={shot.key} className="anim-arrive absolute inset-0 flex flex-col">
            {shot.kind === 'edit' ? <EditShot file={shot.file} events={events} since={since} cwd={cwd} /> : <CommandShot c={shot.command} since={since} />}
          </div>
        )}
      </div>
      {shots.length > 0 && (
        <div className="flex h-11 shrink-0 items-stretch border-t">
          <div ref={strip} className="flex min-w-0 flex-1 items-stretch overflow-x-auto [scrollbar-width:none]">
            {shots.map((s) => {
              const on = s.key === shot?.key
              const o = s.kind === 'command' ? outcomeOf(s.command) : null
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setPinned(s.key === shots[shots.length - 1]?.key && !pinned ? null : s.key)}
                  title={s.kind === 'edit' ? relativeTo(cwd, s.file) : s.command.command}
                  className={cn('flex max-w-[220px] shrink-0 items-center gap-1.5 border-r px-3 text-note', on ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground')}
                >
                  <span className={cn('size-1.5 shrink-0', s.kind === 'edit' ? 'bg-diff-ajout-texte' : o?.tone === 'ko' ? 'bg-etat-danger' : o?.tone === 'running' ? 'bg-etat-actif' : 'bg-muted-foreground/60')} />
                  <span className={cn('truncate', s.kind === 'edit' && 'font-mono')}>{s.kind === 'edit' ? s.file.split('/').pop() : s.command.description || s.command.command}</span>
                </button>
              )
            })}
          </div>
          {pinned ? (
            <button type="button" onClick={() => setPinned(null)} className="flex shrink-0 items-center gap-1.5 border-l px-3 text-note font-medium text-foreground hover:bg-accent">
              {working && <StateIcon state="active" size={9} />}
              {t('ticketStory.v2.live.backToLive')}
            </button>
          ) : (
            <span className="flex shrink-0 items-center gap-1.5 border-l px-3 text-note text-muted-foreground">
              {working && <StateIcon state="active" size={9} />}
              {t('ticketStory.v2.live.following')}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

/** A file in the frame: its name as a title, then its changes, the latest on top. */
function EditShot({ file, events, since, cwd }: { file: string; events: TrailEvent[]; since: number; cwd: string }): React.JSX.Element {
  const changes = events.filter((e) => e.kind === 'edit' && e.file === file).slice(-6).reverse()
  let plus = 0
  let minus = 0
  for (const e of changes) for (const h of e.hunks ?? []) for (const l of h.lines) l[0] === '+' ? plus++ : l[0] === '-' && minus++
  const created = changes.some((e) => e.created)
  return (
    <>
      <div className="shrink-0 border-b px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="text-ui font-medium">{t(created ? 'ticketStory.v2.director.creating' : 'ticketStory.v2.director.writing', { what: file.split('/').pop() ?? file })}</span>
          <span className="font-mono text-note tabular-nums">
            <span className="text-diff-ajout-texte">+{plus}</span> <span className="text-diff-retrait-texte">−{minus}</span>
          </span>
        </div>
        <div className="truncate font-mono text-micro text-muted-foreground">{relativeTo(cwd, file)}</div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {changes.map((e, k) => (
          <Change key={`${e.at}:${k === 0 ? 'top' : k}`} event={e} play={k === 0 && e.at >= since} faded={k > 0} />
        ))}
      </div>
    </>
  )
}

/** A command in the frame: what it's for, in words, and how it went; the command and its output under. */
function CommandShot({ c, since }: { c: TrailEvent; since: number }): React.JSX.Element {
  const o = outcomeOf(c)
  const now = useNow(o.tone === 'running')
  const [raw, setRaw] = useState(false)
  const lines = (c.output ?? '').split('\n')
  return (
    <>
      <div className="shrink-0 border-b px-4 py-3">
        <div className="text-ui font-medium">{c.description || t('ticketStory.v2.director.aCommand')}</div>
        <div className="mt-2 flex items-center gap-2">
          <StateIcon state={o.tone === 'running' ? 'active' : o.tone === 'ok' ? 'done' : 'error'} size={12} />
          <span className={cn('text-page font-medium', o.tone === 'ko' ? 'text-etat-danger-texte' : o.tone === 'ok' ? 'text-etat-succes' : 'text-foreground')}>{o.text}</span>
          {o.tone === 'running' && <span className="font-mono text-note text-muted-foreground tabular-nums">{formatDuration(now - c.at)}</span>}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-black/60 px-4 py-3 font-mono text-[12px] leading-5" data-since={since}>
        <div className="flex gap-2 whitespace-pre-wrap break-all text-foreground">
          <span className="text-etat-succes select-none">$</span>
          <span className="min-w-0">
            {c.command}
            {o.tone === 'running' && <span className="curseur-terminal ml-1 inline-block h-3.5 w-1.5 translate-y-0.5 bg-foreground/80" />}
          </span>
        </div>
        {c.output && (
          <>
            <div className={cn('mt-1 whitespace-pre-wrap break-all', o.tone === 'ko' ? 'text-etat-danger-texte/90' : 'text-muted-foreground')}>{(raw ? lines : lines.slice(-4)).join('\n')}</div>
            {lines.length > 4 && (
              <button type="button" onClick={() => setRaw((x) => !x)} className="mt-2 text-note text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                {raw ? t('ticketStory.v2.director.lessOutput') : t('ticketStory.v2.director.allOutput', { count: lines.length })}
              </button>
            )}
          </>
        )}
      </div>
    </>
  )
}
