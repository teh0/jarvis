// A mission's internal note: its entries by day, who wrote each, typed in as they come.
import { useEffect, useRef, useState } from 'react'
import type { MissionView, NoteEntry } from '../../../../shared/entities'
import { Inline } from '@/components/question/ask'
import { t } from '../../../../shared/i18n'
import { Prose } from '@/components/content/prose'
import { EmptyState } from '@/components/ui/empty-state'

/** The mission in a sentence: its brief's first paragraph, or the goal of a mission from before the brief. */
export function missionLead(m: Pick<MissionView, 'goal' | 'brief'>): string {
  const first = (m.brief ?? '').split(/\n\s*\n/).find((p) => p.trim() && !/^\s*(?:[-*+]|\d+[.)]|#)/.test(p))
  return first ? first.replace(/\s*\n\s*/g, ' ').trim() : m.goal
}

/** Each kind of line on the note: a decision, a lesson, something to come back to, something that waits on the person. */
const NOTE_LABEL = { decision: 'mission.noteDecision', learned: 'mission.noteLearned', followup: 'mission.noteFollowup', pending: 'mission.notePending' } as const

/**
 * The mission's note (Theo, 2026-10-27: « ça fonctionne, mais c'est pas sexy »), read as a page: a column of 680 px at
 * most; the brief first, its opening paragraph as a lead, its parts (Dedans, Dehors, Fini quand) under small headings;
 * then what came on the way, day by day, newest first: the hour in grey, the kind in a grey word, the sentence — who
 * decided it, in grey at its end. The newest types on as it arrives. No pill, no colour, no count.
 */
export function NoteTimeline({ mission: m }: { mission: MissionView }): React.JSX.Element {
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
  const sorted = [...entries].sort((a, b) => b.at.localeCompare(a.at))
  const days: { day: string; list: NoteEntry[] }[] = []
  for (const e of sorted) {
    const day = e.at ? noteDay(e.at) : ''
    if (days.at(-1)?.day === day) days.at(-1)?.list.push(e)
    else days.push({ day, list: [e] })
  }
  const newest = sorted[0]
  return (
    <section className="flex max-w-[680px] flex-col gap-10 px-6 pt-4 pb-10">
      {m.brief?.trim() && (
        <Prose
          text={m.brief}
          className="text-default prose-p:my-2 prose-p:leading-6 prose-ul:my-2 prose-ul:pl-5 prose-li:my-1 prose-li:leading-6 prose-headings:mt-7 prose-headings:mb-2 prose-headings:text-body [&>p:first-child]:text-reading [&>p:first-child]:leading-7 [&>p:first-child]:text-default"
        />
      )}
      {sorted.length === 0 && !m.brief?.trim() && <EmptyState inline className="px-4">{t('mission.nothing')}</EmptyState>}
      {sorted.length > 0 && (
        <div className="flex flex-col gap-6">
          <h3 className="text-heading font-semibold text-default">{t('mission.history')}</h3>
          {days.map(({ day, list }) => (
            <div key={day || 'undated'} className="flex flex-col gap-3">
              {day && <h4 className="text-small font-medium text-subtle">{day}</h4>}
              <ol className="flex flex-col gap-3.5">
                {list.map((e) => {
                  const [said, who] = splitWho(e.text)
                  return (
                    <li key={`${e.kind}:${e.at}:${e.text}`} className="grid grid-cols-[44px_minmax(0,1fr)] gap-x-3 text-body leading-6">
                      <time className="text-small leading-6 text-subtle tabular-nums" title={e.at ? new Date(e.at).toLocaleString('fr-FR') : undefined}>
                        {e.at ? HOUR.format(new Date(e.at)) : ''}
                      </time>
                      <p className="text-default">
                        <span className="mr-2 text-small font-medium text-subtle">{t(NOTE_LABEL[e.kind] ?? 'mission.noteLearned')}</span>
                        {e === newest ? <Typed text={said} /> : <Inline text={said} />}
                        {who && <span className="text-subtle"> — {who}</span>}
                      </p>
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

/** Who said it, when a line ends on it (« … — la personne. », « … — la personne (feu vert du 24/10). »): set apart. */
export function splitWho(text: string): [string, string] {
  const m = /\s+—\s+(la personne(?:\s*\([^)]*\))?)\.?\s*$/i.exec(text)
  return m ? [text.slice(0, m.index).replace(/[.\s]+$/, ''), m[1]] : [text, '']
}

/** « 16:20 » today, « hier 16:20 », else « 21 oct. 16:20 ». */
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

/** A day of the note: « Aujourd'hui », « Hier », else « 24 oct. ». */
function noteDay(iso: string): string {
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
