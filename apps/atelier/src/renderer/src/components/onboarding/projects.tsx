import { useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { RelativeTime } from '@/components/ui/misc'
import { StateDot } from '@/components/ui/state-dot'
import { FolderOpen, X } from '@/components/ui/icons'
import PathChip from '@/components/settings/pathChip'
import { home, type StepBodyProps, type StepDef } from '@/components/onboarding/step'

type Repo = { path: string; name: string; touchedAt: number }

/** The repos under the folders Jarvis looks in. */
const reposUnder = (roots: string[], l: Repo[]): Repo[] => l.filter((r) => roots.some((x) => r.path.startsWith(`${x.replace(/\/$/, '')}/`)))
const parentOf = (p: string): string => home(p.slice(0, p.lastIndexOf('/') + 1))
/** How many repos the page shows before saying how many more: four rows of two. */
const SHOWN = 8

/**
 * Your projects: the folders where I look for your code (Settings › Folders; ~/Sites by default), side by side, one more
 * added through the Mac's dialog; then the repos I find there, the latest touched first, coming one after the other as
 * cards. Satisfied once one is found.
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
    <div className="flex flex-col items-center gap-8">
      <section className="scene-rise flex flex-wrap items-center justify-center gap-2">
        {roots === null && <span className="text-sm text-muted">{t('settings.reading')}</span>}
        {roots?.map((r) => (
          <span key={r} className="flex items-center gap-0.5">
            <PathChip path={r} />
            {roots.length > 1 && (
              <Button variant="glyph" size="icon-sm" title={t('settings.folders.remove')} aria-label={t('settings.folders.remove')} onClick={() => persist(roots.filter((x) => x !== r))}>
                <X />
              </Button>
            )}
          </span>
        ))}
        <Button variant="ghost" size="sm" className="onboarding-press" onClick={() => void add()}>
          <FolderOpen />
          {t('onboarding.projects.add')}
        </Button>
      </section>
      <section className="flex w-full flex-col items-center gap-3">
        <span className="scene-rise flex h-6 items-center gap-2 text-sm text-muted" style={{ '--i': 1 } as React.CSSProperties}>
          {!repos && <StateDot state="active" pulse />}
          {repos ? t('onboarding.projects.found', { count: repos.length }) : t('onboarding.projects.looking')}
        </span>
        {repos?.length === 0 && <p className="scene-arrive text-center text-sm text-muted">{t('onboarding.projects.none')}</p>}
        {!!repos?.length && (
          <ul className="grid w-full grid-cols-2 gap-2">
            {repos.slice(0, SHOWN).map((r, i) => (
              <li key={r.path} className="onboarding-repo flex min-w-0 flex-col gap-0.5 rounded-card border border-subtle bg-base-low px-4 py-3" style={{ '--i': i } as React.CSSProperties}>
                <span className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-strong">{r.name}</span>
                  {r.touchedAt > 0 && <RelativeTime date={new Date(r.touchedAt).toISOString()} className="shrink-0 font-mono text-faint" />}
                </span>
                <span className="truncate font-mono text-xs text-muted" title={r.path}>
                  {parentOf(r.path)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {repos && repos.length > SHOWN && <span className="scene-arrive text-xs text-muted">{t('onboarding.projects.more', { count: repos.length - SHOWN })}</span>}
      </section>
    </div>
  )
}

export const projectsStep: StepDef = {
  probe: () => Promise.all([window.atelier.roots(), window.atelier.tunnel.repos()]).then(([r, l]) => reposUnder(r, l).length > 0),
  Body: ProjectsBody,
}
