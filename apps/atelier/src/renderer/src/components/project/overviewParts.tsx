// The project overview's parts: its head, what waits on you, what to pick up again.
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import type { HomeData } from '../../../../shared/home'
import { plainText } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import type { Mission } from '@/lib/missions'
import { ProjectSquare } from '@/components/project/projectSquare'
import { navigation } from '@/lib/navigation'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Pressable } from '@/components/ui/pressable'
import { Tooltip } from '@/components/ui/tooltip'
import { ChartBar, Globe, LogoGithub } from '@/components/ui/icons'
import { useTyped } from '@/components/ui/scene'
import StackLogo from '@/components/project/stackLogo'
import { WaitingCard } from '@/components/shell/homeBlocks'
import { SectionHeader } from '@/components/ui/section-header'
import { StateLabel } from '@/components/ui/state'
import { Pill } from '@/components/ui/pill'
import { ListRow } from '@/components/shell/listPage'
import { MissionLine, talkState } from '@/components/shell/conversationList'
import type { Talk } from '@/components/shell/lists'

/** A gesture of the head: its icon alone, quiet, its words in a tooltip. */
export type HeadAction = { label: string; icon: React.ReactNode; onClick: () => void }

/** The README's sentence writes itself in this long at most, whatever its length: the entrance stays under a second. */
const ABOUT_MS = 560

/**
 * Who the project is, airy (Theo, 2026-11-17: « plus alléchante »): its square at 48, its name, its README's sentence;
 * under them its repo, its links and its stacks as small quiet chips; at its right what one opens from here, in quiet
 * icons — the Finder, the production, the simulator. `typing`: the scene's entrance — the square appears, the name
 * comes, the sentence writes itself once read (`about` null until then), the chips and icons after it.
 */
export function OverviewHeader({ project, about, stacks, links, actions, onIcon, typing }: { project: Project; about: string | null; stacks: string[]; links: { kind: string; label: string; url: string }[]; actions: HeadAction[]; onIcon?: () => void; typing: boolean }): React.JSX.Element {
  const sentence = about === null ? '' : about ? plainText(about) : t('overview.noAbout')
  const typed = useTyped(sentence, typing, Math.max(4, Math.min(26, ABOUT_MS / Math.max(1, sentence.length))))
  return (
    <header className="flex items-start gap-5">
      {/* Its square opens its icon's settings: the image, the repo's path, what is found. */}
      <Tooltip label={t('projectIcon.change')}>
        <Pressable onClick={onIcon} aria-label={t('projectIcon.change')} className="shrink-0">
          <ProjectSquare project={project.path} name={project.name} size={48} radius="12px" className="ov-square" />
        </Pressable>
      </Tooltip>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="ov-name heading-xl text-strong">{project.name}</h1>
          {/* Its place kept while it is read and written, so nothing under it jumps; read whole by a screen reader. */}
          <p className="line-clamp-2 max-w-[72ch] text-md text-muted" aria-label={sentence || undefined}>
            <span aria-hidden>{typed || '\u00a0'}</span>
            {typed.length < sentence.length && <span className="scene-caret" aria-hidden />}
          </p>
        </div>
        {(project.slug || links.length > 0 || stacks.length > 0) && (
          <div className="ov-after flex flex-wrap items-center gap-1.5">
            {project.slug && <Property icon={<LogoGithub className="size-3.5" />} label={project.slug} mono onClick={() => window.open(`https://github.com/${project.slug}`)} />}
            {links.map((l) => (
              <Property key={l.url} icon={l.kind === 'monitor' ? <ChartBar className="size-3.5" /> : <Globe className="size-3.5" />} label={l.label} onClick={() => navigation.current?.openUrl(l.url, project.path)} />
            ))}
            {stacks.map((s) => (
              <Property key={s} icon={<StackLogo stack={s} size={14} />} label={s} />
            ))}
          </div>
        )}
      </div>
      <div className="ov-after flex shrink-0 items-center gap-0.5">
        {actions.map((a) => (
          <Tooltip key={a.label} label={a.label}>
            <Button variant="quiet" size="icon-sm" type="button" aria-label={a.label} onClick={a.onClick}>
              {a.icon}
            </Button>
          </Tooltip>
        ))}
      </div>
    </header>
  )
}

/** A property of the project in its head: its icon, its word, a hairline round it; a link when it leads somewhere. */
export function Property({ icon, label, mono = false, onClick }: { icon: React.ReactNode; label: string; mono?: boolean; onClick?: () => void }): React.JSX.Element {
  const cls = cn('flex h-7 max-w-64 items-center gap-1.5 rounded-control border border-subtle px-2 text-default', mono ? 'font-mono text-xs' : 'text-xs')
  const inside = (
    <>
      <span className="flex shrink-0 text-muted">{icon}</span>
      <span className="truncate">{label}</span>
    </>
  )
  return onClick ? (
    <Pressable onClick={onClick} className={cn(cls, 'transition-colors duration-120 hover:border-normal hover:bg-hover')}>
      {inside}
    </Pressable>
  ) : (
    <span className={cls}>{inside}</span>
  )
}

/**
 * What waits on you, the home's living card each (a question to answer, a demo to test, a shipment to validate): what
 * it is, a grey line of why, and at its foot the verb that leads to it with its amber dot — where one acts. `late`: what
 * comes once the page is open rises on its own.
 */
export function WaitingCards({ waiting, late, onOpen }: { waiting: HomeData['waiting']; late: boolean; onOpen: (session: string) => void }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <SectionHeader count={waiting.length > 1 ? waiting.length : undefined}>{t('overview.waiting')}</SectionHeader>
      <div className="grid grid-cols-1 gap-3 @min-2xl:grid-cols-2 @min-4xl:grid-cols-3">
        {waiting.map((w) => {
          const key = `${w.mission}:${w.kind}:${w.detail}`
          const card = { key, project: w.project, projectName: w.projectName, session: w.session, verb: t(`overview.go.${w.kind}`), title: w.label, detail: w.detail }
          return <WaitingCard key={key} w={card} bare late={late} onOpen={() => onOpen(w.session)} />
        })}
      </div>
    </div>
  )
}

/**
 * What to pick up again: the missions under way, then the discussions last touched, a row each as their lists draw
 * them; one click reopens it. Six at most, the rest behind « Tout voir ».
 */
export function Resume({ missions, talks, waitingOn, onOpen, onMore }: { missions: Mission[]; talks: Talk[]; waitingOn: (session: string) => number; onOpen: (session: string) => void; onMore: () => void }): React.JSX.Element {
  const shownMissions = missions.slice(0, 3)
  const shownTalks = [...talks].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6 - shownMissions.length)
  const more = missions.length + talks.length > shownMissions.length + shownTalks.length
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <SectionHeader
        action={
          more && (
            <Button variant="link" size="inline" type="button" onClick={onMore} className="text-xs">
              {t('overview.all')}
            </Button>
          )
        }
      >
        {t('overview.resume')}
      </SectionHeader>
      {shownMissions.length + shownTalks.length === 0 ? (
        <EmptyState art="talk" small className="py-4">
          {t('overview.resumeNone')}
        </EmptyState>
      ) : (
        <div className="ov-resume flex flex-col gap-px">
          {shownMissions.map((m) => (
            <MissionLine key={m.id} appear mission={m} waiting={waitingOn(m.session) > 0} onClick={() => onOpen(m.session)} />
          ))}
          {shownTalks.map((d) => {
            const waiting = waitingOn(d.session) > 0
            return (
              <ListRow
                key={d.session}
                mark={<StateLabel state={talkState(d, waiting)} showWord={false} />}
                title={d.title || t('shell.untitled')}
                twin={d.twin}
                detail={d.excerpt}
                trailing={waiting && <Pill tone="attention" size="sm">{t('shell.group.waiting')}</Pill>}
                date={d.updated_at}
                onClick={() => onOpen(d.session)}
              />
            )
          })}
        </div>
      )}
    </section>
  )
}
