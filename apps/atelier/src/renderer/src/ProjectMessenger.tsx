import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { groupOf, nowOf, type Group, type Mission } from './lib/missions'
import { Inline } from './AskView'
import { MissionPicture, type Statut } from '@/components/bureau/missionPicture'
import { MissionIcon } from '@/components/bureau/missionIcon'
import { useProjectIcon } from '@/components/design/projectIcon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

const GROUPS: Group[] = ['waiting', 'working', 'discussion', 'done']
const STATUT: Record<Group, Statut> = { waiting: 'attention', working: 'actif', discussion: 'disponible', done: 'termine' }


/**
 * A project's messenger window (langage.md, « Le bureau »; Theo, 2026-10-23: « l'intérieur de la fenêtre d'un projet en
 * vraie messagerie »): the project at the top, as the person's own band in Messenger — its icon, its name, what waits
 * on you; a new mission and its foundation a click away; a search; then its missions as contacts, grouped by what
 * they ask of you — each with its picture in its status frame, its name, its status in words, and its personal message:
 * what it does now. A click opens its conversation.
 */
export default function ProjectMessenger({
  project,
  onOpen,
  onStart,
  onFoundation,
}: {
  project: Project
  onOpen: (session: string) => void
  onStart: () => void
  onFoundation: () => void
}): React.JSX.Element {
  const [missions, setMissions] = useState<Mission[] | null>(null)
  const [query, setQuery] = useState('')
  useEffect(() => {
    setMissions(null)
    const read = (): void => void window.atelier.mission.list(project.path).then(setMissions).catch(() => undefined)
    read()
    const timer = setInterval(read, 2000)
    return () => clearInterval(timer)
  }, [project.path])
  const icon = useProjectIcon(project.path)
  const list = (missions ?? []).filter((m) => !query.trim() || m.title.toLowerCase().includes(query.trim().toLowerCase()))
  const waiting = (missions ?? []).filter((m) => groupOf(m) === 'waiting').length

  return (
    <div className="flex min-h-0 flex-1 flex-col text-[12px] text-[var(--bureau-encre)]">
      {/* The project, as Messenger's own band. */}
      <div className="bureau-bandeau grid grid-cols-[52px_minmax(0,1fr)] items-center gap-2.5 p-2.5">
        {icon ? (
          // A project has no status of its own (Theo, 2026-10-24: « le fond vert sur ce projet, bizarre »): a silver frame,
          // amber only when one of its missions waits on you; white under a logo with see-through corners.
          <span className="bureau-dp size-[52px] rounded-[var(--bureau-r-popup)] p-1" data-statut={waiting ? 'attention' : 'neutre'}>
            <img src={icon.url} alt="" draggable={false} className="size-full rounded-[var(--bureau-r-controle)] bg-[var(--bureau-fenetre)] object-cover" />
          </span>
        ) : (
          <MissionPicture logo size={52} statut={waiting ? 'attention' : 'disponible'} />
        )}
        <span className="min-w-0">
          <span className="flex items-baseline gap-1.5">
            <b className="truncate text-[13px] font-semibold">{project.name}</b>
            <span className="shrink-0 text-[11px] text-[var(--bureau-encre-douce)]">{t('messenger.count', { count: missions?.length ?? 0 })}</span>
          </span>
          <span className={cn('block truncate text-[11px]', waiting ? 'font-semibold text-[var(--bureau-attention)]' : 'text-[var(--bureau-lien)]')}>
            {waiting ? t('messenger.waiting', { count: waiting }) : t('messenger.nothingWaits')}
          </span>
        </span>
      </div>

      <div className="flex gap-1 border-b border-[var(--bureau-groupe-bord)] bg-[image:var(--bureau-outils-messenger)] px-2 py-1.5">
        <Button variant="gel" size="xs" className="h-[22px] px-2 text-[11px]" onClick={onStart}>
          ＋ {t('missions.start')}
        </Button>
        <Button variant="gel" size="xs" className="h-[22px] px-2 text-[11px]" onClick={onFoundation}>
          {t('messenger.foundation')}
        </Button>
      </div>

      <div className="px-2 pt-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('messenger.search')}
          className="h-6 rounded-[var(--bureau-r-item)] border-[var(--bureau-bord-clair)] bg-[var(--bureau-fenetre)] px-1.5 text-[12px] italic placeholder:text-[var(--bureau-encre-pale)] focus-visible:not-italic"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pt-1 pb-2">
        {missions && missions.length === 0 && <p className="px-3 py-3 text-[var(--bureau-encre-douce)] italic">{t('messenger.empty')}</p>}
        {GROUPS.map((g) => {
          const here = list.filter((m) => groupOf(m) === g)
          if (here.length === 0) return null
          return (
            <Collapsible key={g} defaultOpen={g !== 'done'}>
              <CollapsibleTrigger className="group flex w-full items-center gap-1.5 px-2.5 py-1 text-left font-semibold text-[var(--bureau-encre-bandeau)]">
                <span className="w-2.5 text-[9px] text-[var(--bureau-encre-triangle)] transition-transform group-data-[state=open]:rotate-90">▶</span>
                {t(`missions.group.${g}`)}
                <span className="font-normal text-[var(--bureau-encre-pale)]">({here.length})</span>
              </CollapsibleTrigger>
              <CollapsibleContent>
                {here.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onOpen(m.session)}
                    className="grid w-full grid-cols-[32px_minmax(0,1fr)] items-center gap-2 rounded-[var(--bureau-r-controle)] border border-transparent py-[3px] pr-2.5 pl-6 text-left hover:border-[var(--bureau-bord-champ-survol)] hover:bg-[var(--bureau-survol)] focus-visible:border-[var(--bureau-bord-champ-focus)] focus-visible:bg-[var(--bureau-selection)] focus-visible:outline-none"
                  >
                    <MissionIcon project={project.path} name={project.name} statut={STATUT[g]} size={32} />
                    <span className="min-w-0">
                      <span className="flex min-w-0 items-baseline gap-1">
                        <b className="truncate font-semibold">{m.title || t('mission.untitled')}</b>
                        <span className="shrink-0 text-[var(--bureau-encre-pale)]">({t(`messenger.statut.${STATUT[g]}`)})</span>
                      </span>
                      <span className={cn('block truncate italic', g === 'waiting' ? 'text-[var(--bureau-attention)]' : 'text-[var(--bureau-encre-douce)]')}>
                        <Inline text={nowOf(m, g, project.name)} />
                      </span>
                    </span>
                  </button>
                ))}
              </CollapsibleContent>
            </Collapsible>
          )
        })}
      </div>
    </div>
  )
}
