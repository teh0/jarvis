// A mission's internal note: its entries by day, who wrote each, typed in as they come.
import { useEffect, useRef, useState } from 'react'
import type { MissionView, NoteEntry } from '../../../../shared/entities'
import { shortId } from '../../../../shared/format'
import { Inline } from '@/components/question/ask'
import { t, type MessageKey } from '../../../../shared/i18n'
import { EmptyState } from '@/components/ui/empty-state'
import { Timeline, TimelineDay, TimelineItem, type TimelineTone } from '@/components/ui/timeline'
import { ArrowBendDownRightFill, BellFill, CheckCircleFill, FlagFill, GavelFill, LightbulbFill, NotebookFill, TrophyFill, XCircleFill, type LucideIcon } from '@/components/ui/icons'
import { NoteBrief } from '@/components/mission/noteBrief'
import { missionMarks, type MissionMark } from './marks'

/** The mission in a sentence: its brief's first paragraph, or the goal of a mission from before the brief. */
export function missionLead(m: Pick<MissionView, 'goal' | 'brief'>): string {
  const first = (m.brief ?? '').split(/\n\s*\n/).find((p) => p.trim() && !/^\s*(?:[-*+]|\d+[.)]|#)/.test(p))
  return first ? first.replace(/\s*\n\s*/g, ' ').trim() : m.goal
}

/** Each kind of line on the note: its word, its glyph and its tone on the spine. */
const NOTE_KIND: Record<NoteEntry['kind'], { label: MessageKey; icon: LucideIcon; tone: TimelineTone }> = {
  decision: { label: 'mission.noteDecision', icon: GavelFill, tone: 'accent' },
  learned: { label: 'mission.noteLearned', icon: LightbulbFill, tone: 'warning' },
  followup: { label: 'mission.noteFollowup', icon: ArrowBendDownRightFill, tone: 'muted' },
  pending: { label: 'mission.notePending', icon: BellFill, tone: 'warning' },
}

/** The mission's own moments set among the note's lines: its green light, a ticket waiting, shipped, dropped, its end. */
export const MARK_KIND: Partial<Record<MissionMark['kind'], { label: MessageKey; icon: LucideIcon; tone: TimelineTone; milestone?: boolean }>> = {
  go: { label: 'mission.moment.go', icon: FlagFill, tone: 'success' },
  waiting: { label: 'mission.moment.waiting', icon: BellFill, tone: 'warning' },
  shipped: { label: 'mission.moment.shipped', icon: CheckCircleFill, tone: 'success', milestone: true },
  dropped: { label: 'mission.moment.dropped', icon: XCircleFill, tone: 'muted' },
  done: { label: 'mission.moment.done', icon: TrophyFill, tone: 'success', milestone: true },
}

type Moment = { key: string; at: string; label: MessageKey; icon: LucideIcon; tone: TimelineTone; milestone?: boolean; note?: NoteEntry; mark?: MissionMark }

/**
 * The mission's note (Theo, 2026-10-27: it works but it isn't appealing; 2026-10-28: 'a bit sad', wanting a timeline of
 * milestones, style and polish), read as a page of 680 px at most: the brief as a card, then what came on the way as a
 * timeline, newest first as a log of decisions is read — the note's lines and the mission's own moments (marks.ts) on one
 * spine, a ring at each day. The newest line types on as it arrives, the newest tile breathes while an agent works.
 */
export function NoteTimeline({ mission: m, projectName }: { mission: MissionView; projectName: string }): React.JSX.Element {
  let entries: NoteEntry[] = []
  try {
    entries = JSON.parse(m.notes || '[]') as NoteEntry[]
  } catch {
    entries = []
  }
  // A mission from before the dates: its lines, undated.
  if (entries.length === 0)
    for (const [kind, md] of [['decision', m.decisions], ['learned', m.learned], ['followup', m.followups ?? ''], ['pending', m.pending ?? '']] as const)
      for (const l of md.split('\n').map((x) => x.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim()).filter(Boolean)) entries.push({ kind, text: l, at: '' })
  const moments: Moment[] = [
    ...entries.map((e): Moment => ({ key: `${e.kind}:${e.at}:${e.text}`, at: e.at, ...(NOTE_KIND[e.kind] ?? NOTE_KIND.learned), note: e })),
    ...missionMarks(m).flatMap((x): Moment[] => {
      const kind = MARK_KIND[x.kind]
      return kind ? [{ key: x.id, at: x.at, ...kind, mark: x }] : []
    }),
  ].sort((a, b) => b.at.localeCompare(a.at))
  const newestNote = moments.find((x) => x.note)
  const working = m.runs.some((r) => !r.ended_at)
  // What was there when the page opened stays still; what comes after slides in.
  const seen = useRef<Set<string> | null>(null)
  seen.current ??= new Set(moments.map((x) => x.key))
  const out: React.ReactNode[] = []
  let day: string | null = null
  for (const [i, x] of moments.entries()) {
    const d = x.at ? noteDay(x.at) : ''
    if (d !== day) {
      day = d
      if (d) out.push(<TimelineDay key={`day-${d}`}>{d}</TimelineDay>)
    }
    out.push(
      <TimelineItem
        key={x.key}
        icon={x.icon}
        tone={x.tone}
        kind={t(x.label)}
        time={x.at ? HOUR.format(new Date(x.at)) : undefined}
        timeTitle={x.at ? new Date(x.at).toLocaleString('fr-FR') : undefined}
        milestone={x.milestone}
        live={i === 0 && working}
        fresh={!seen.current.has(x.key)}
      >
        {x.note ? <NoteSentence entry={x.note} typed={x === newestNote} /> : x.mark && <MarkSentence mark={x.mark} projectName={projectName} />}
      </TimelineItem>,
    )
  }
  return (
    <section className="flex max-w-[680px] flex-col gap-section px-6 pt-4 pb-10">
      {m.brief?.trim() && <NoteBrief mission={m} />}
      {moments.length === 0 && !m.brief?.trim() && <EmptyState icon={NotebookFill}>{t('mission.nothing')}</EmptyState>}
      {(moments.length > 0 || m.brief?.trim()) && (
        <div className="flex flex-col gap-row">
          <h3 className="heading-md text-default">{t('mission.history')}</h3>
          {moments.length > 0 ? <Timeline label={t('mission.history')}>{out}</Timeline> : <EmptyState inline className="px-0">{t('mission.nothing')}</EmptyState>}
        </div>
      )}
    </section>
  )
}

/** A line of the note: what was said, who said it in grey at its end. */
function NoteSentence({ entry, typed }: { entry: NoteEntry; typed: boolean }): React.JSX.Element {
  const [said, who] = splitWho(entry.text)
  return (
    <p className="leading-6">
      {typed ? <Typed text={said} /> : <Inline text={said} />}
      {who && <span className="font-normal text-subtle"> — {who}</span>}
    </p>
  )
}

/** One of the mission's moments in words: its ticket's id in mono and its title, or the mission's own sentence. */
export function MarkSentence({ mark, projectName }: { mark: MissionMark; projectName: string }): React.JSX.Element {
  if (!('ticket' in mark)) return <p className="leading-6">{t(mark.kind === 'done' ? 'mission.moment.doneText' : 'mission.moment.goText')}</p>
  const id = shortId(projectName, mark.ticket.number)
  return (
    <p className="leading-6">
      {id && <span className="mr-inline font-mono text-xs text-subtle">{id}</span>}
      {mark.ticket.title}
    </p>
  )
}

const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

/** Who said it, when a line ends on it ('… — the person.', '… — the person (go-ahead of 24/10).'): set apart. */
export function splitWho(text: string): [string, string] {
  const m = /\s+—\s+(la personne(?:\s*\([^)]*\))?)\.?\s*$/i.exec(text)
  return m ? [text.slice(0, m.index).replace(/[.\s]+$/, ''), m[1]] : [text, '']
}

/** '16:20' today, 'yesterday 16:20', else '21 Oct. 16:20'. */
export function noteDate(iso: string): string {
  const d = new Date(iso)
  const hour = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  const day = (x: Date): string => x.toDateString()
  const now = new Date()
  if (day(d) === day(now)) return hour
  const y = new Date(now)
  y.setDate(now.getDate() - 1)
  if (day(d) === day(y)) return `${t('mission.yesterday')} ${hour}`
  return `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} ${hour}`
}

/** A day of the note: 'Today', 'Yesterday', else '24 Oct.'. */
export function noteDay(iso: string): string {
  const d = new Date(iso)
  const day = (x: Date): string => x.toDateString()
  const now = new Date()
  if (day(d) === day(now)) return t('mission.today')
  const y = new Date(now)
  y.setDate(now.getDate() - 1)
  if (day(d) === day(y)) return t('mission.yesterdayDay')
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

/** The newest line, typed on when it arrives. */
function Typed({ text }: { text: string }): React.JSX.Element {
  return <Inline text={useTyped(text)} />
}

/**
 * The text as it is being written: on a change, what it shares with the last version shows at once,
 * the rest arrives a few letters at a time. The first time, and without motion, it shows whole.
 */
function useTyped(text: string): string {
  const [length, setLength] = useState(text.length)
  const last = useRef(text)
  useEffect(() => {
    const before = last.current
    last.current = text
    if (before === text) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return void setLength(text.length)
    let same = 0
    while (same < before.length && same < text.length && before[same] === text[same]) same++
    setLength(same)
    const timer = setInterval(() => {
      setLength((n) => {
        if (n >= text.length) {
          clearInterval(timer)
          return n
        }
        return Math.min(text.length, n + 3)
      })
    }, 16)
    return () => clearInterval(timer)
  }, [text])
  return text.slice(0, length)
}
