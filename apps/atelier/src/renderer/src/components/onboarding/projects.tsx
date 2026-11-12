import { useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { RelativeTime } from '@/components/ui/misc'
import { SectionHeader } from '@/components/ui/section-header'
import { Folder, FolderOpen } from '@/components/ui/icons'
import { RowGroup, SettingsRow } from '@/components/settings/section'
import PathChip from '@/components/settings/pathChip'
import { home, type StepBodyProps, type StepDef } from '@/components/onboarding/step'

type Repo = { path: string; name: string; touchedAt: number }

/** The repos under the folders Jarvis looks in. */
const reposUnder = (roots: string[], l: Repo[]): Repo[] => l.filter((r) => roots.some((x) => r.path.startsWith(`${x.replace(/\/$/, '')}/`)))
const parentOf = (p: string): string => home(p.slice(0, p.lastIndexOf('/') + 1))
/** How many repos the page lists before saying how many more. */
const SHOWN = 8

/**
 * Your projects: the folders where I look for your code (Settings › Folders; ~/Sites by default), one more added
 * through the Mac's dialog, and the repos I find there, the latest touched first. Satisfied once one is found.
 */
function ProjectsBody({ report }: StepBodyProps): React.JSX.Element {
  const [roots, setRoots] = useState<string[] | null>(null)
  const [repos, setRepos] = useState<Repo[] | null>(null)
  const read = (r: string[]): void => {
    setRoots(r)
    setRepos(null)
    void window.atelier.tunnel.repos().then((l) => {
      const found = reposUnder(r, l)
      setRepos(found)
      report(found.length > 0)
    })
  }
  useEffect(() => void window.atelier.roots().then(read), [])
  const persist = (l: string[]): void => void window.atelier.setRoots(l).then(read)
  // A repo picked by hand: the folder it lies in, where its neighbours are.
  const add = async (): Promise<void> => {
    const f = await window.atelier.tunnel.pick()
    if (!f || !roots) return
    const folder = f.isRepo ? f.path.slice(0, f.path.lastIndexOf('/')) : f.path
    if (!roots.includes(folder)) persist([...roots, folder])
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-2">
        <RowGroup>
          {roots === null && <EmptyState inline>{t('settings.reading')}</EmptyState>}
          {roots?.map((r) => (
            <SettingsRow key={r} icon={Folder} label={<PathChip path={r} />}>
              {roots.length > 1 && (
                <Button variant="ghost" size="sm" onClick={() => persist(roots.filter((x) => x !== r))}>
                  {t('settings.folders.remove')}
                </Button>
              )}
            </SettingsRow>
          ))}
        </RowGroup>
        <span>
          <Button variant="secondary" size="sm" onClick={() => void add()}>
            <FolderOpen />
            {t('onboarding.projects.add')}
          </Button>
        </span>
      </section>
      <section className="flex flex-col gap-1">
        <SectionHeader className="flex h-7 items-center px-0">
          {repos ? t('onboarding.projects.found', { count: repos.length }) : t('onboarding.projects.looking')}
        </SectionHeader>
        {repos?.length === 0 && <p className="text-sm text-muted">{t('onboarding.projects.none')}</p>}
        {repos?.slice(0, SHOWN).map((r, i) => (
          <div key={r.path} className="onboarding-rise flex h-8 min-w-0 items-center gap-3" style={{ '--i': i } as React.CSSProperties}>
            <span className="w-45 shrink-0 truncate text-sm text-default">{r.name}</span>
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted" title={r.path}>
              {parentOf(r.path)}
            </span>
            {r.touchedAt > 0 && <RelativeTime date={new Date(r.touchedAt).toISOString()} className="font-mono text-faint" />}
          </div>
        ))}
        {repos && repos.length > SHOWN && <span className="pt-1 text-xs text-muted">{t('onboarding.projects.more', { count: repos.length - SHOWN })}</span>}
      </section>
    </div>
  )
}

export const projectsStep: StepDef = {
  probe: () => Promise.all([window.atelier.roots(), window.atelier.tunnel.repos()]).then(([r, l]) => reposUnder(r, l).length > 0),
  Body: ProjectsBody,
}
