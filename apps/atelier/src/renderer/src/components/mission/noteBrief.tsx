import type { MissionView } from '../../../../shared/entities'
import { t } from '../../../../shared/i18n'
import { Inline } from '@/components/question/ask'
import { Prose } from '@/components/content/prose'
import { Card } from '@/components/ui/card'
import { CheckList, CheckRow } from '@/components/ui/check-list'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { ProgressStrip, missionState } from '@/components/mission/header'

/** A part of the brief: its title ('In', 'Out', 'Done when'), its lines when it is a list, else its text. */
type BriefPart = { title: string; items: string[]; text: string }

/** A part's title, as the brief writes it: a `##` heading, or a line in bold alone ('**Dedans**'). */
const HEADING = /^\s*(?:#{2,4}\s+(.+?)|\*\*(.+?)\*\*:?)\s*$/
const BULLET = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s*)?/
/** The part whose lines are boxes to tick. */
const DONE_WHEN = /fini quand|terminé quand|critère|done when/i

/** The brief split at its parts' titles: what comes before them is its lead. */
function briefParts(md: string): { lead: string; parts: BriefPart[] } {
  const lead: string[] = []
  const parts: BriefPart[] = []
  for (const line of md.split('\n')) {
    const h = HEADING.exec(line)
    if (h) parts.push({ title: (h[1] ?? h[2]).trim(), items: [], text: '' })
    else if (!parts.length) lead.push(line)
    else if (BULLET.test(line)) parts[parts.length - 1].items.push(line.replace(BULLET, '').trim())
    else if (line.trim()) parts[parts.length - 1].text += `${line}\n`
  }
  return { lead: lead.join('\n').trim(), parts }
}

/**
 * The mission's brief as a card (Theo, 2026-10-28: the note wanted style and polish): a band on top, washed in the
 * accent, with Jarvis's mark, 'The brief' and where the tickets stand; the lead under it; then its parts as small
 * labelled groups — 'Done when' as boxes, ticked once the mission is done.
 */
export function NoteBrief({ mission: m }: { mission: MissionView }): React.JSX.Element {
  const { lead, parts } = briefParts(m.brief ?? '')
  const done = m.status === 'done'
  return (
    <Card className="overflow-hidden">
      <div className="flex min-h-10 items-center gap-inline border-b border-accent/20 bg-accent/15 px-4 py-inline">
        <JarvisMark size={20} working={m.runs.some((r) => !r.ended_at)} />
        <span className="flex-1 text-xs font-medium text-muted">{t('mission.noteBrief')}</span>
        {m.tickets.length > 0 ? <ProgressStrip tickets={m.tickets} gates={m.gates} /> : <span className="text-xs text-subtle">{missionState(m, false).word}</span>}
      </div>
      <div className="flex flex-col gap-row px-4 pt-row pb-4">
        {lead && <Prose text={lead} className="text-sm text-default prose-p:my-0 prose-p:leading-6 [&>p+p]:mt-inline" />}
        {parts.map((p) => (
          <section key={p.title} className="flex flex-col gap-1 border-t border-subtle pt-row">
            <h4 className="text-xs font-medium text-muted">{p.title}</h4>
            {DONE_WHEN.test(p.title) && p.items.length > 0 ? (
              <CheckList>
                {p.items.map((it) => (
                  <CheckRow key={it} state={done ? 'done' : 'todo'} className="[&>span]:py-1">
                    <Inline text={it} />
                  </CheckRow>
                ))}
              </CheckList>
            ) : p.items.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {p.items.map((it) => (
                  <li key={it} className="flex items-baseline gap-inline text-sm leading-6 text-default">
                    <span aria-hidden className="size-1 shrink-0 -translate-y-0.5 rounded-full bg-text-faint" />
                    <span className="min-w-0">
                      <Inline text={it} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Prose text={p.text} className="text-sm text-default prose-p:my-0 prose-p:leading-6" />
            )}
          </section>
        ))}
      </div>
    </Card>
  )
}
