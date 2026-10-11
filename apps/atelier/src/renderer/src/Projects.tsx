import { useState } from 'react'
import { ChevronRight, FolderPlus, Plus } from 'lucide-react'
import type { Project, RepoLink, GhState } from '../../shared/types'
import { t } from '../../shared/i18n'
import StackLogo from './StackLogo'
import ProjectPage from './ProjectPage'
import { Button } from '@/components/ui/button'
import { StateLabel } from '@/components/design/state'
import { RowGroup, EmptyRow, SettingsSection } from '@/components/design/settings'
import { ProjectIcon } from '@/components/design/projectIcon'
import { needsSetup } from '../../shared/setup'

export default function Projects({
  projects,
  openAdd,
  openCreate,
  resumeSetup,
  remove,
  repoLinks,
  gh,
}: {
  projects: Project[]
  openAdd: () => void
  /** create a project from scratch with the AI */
  openCreate: () => void
  resumeSetup: (p: Project) => void
  remove: (path: string) => void
  repoLinks: Map<string, RepoLink>
  gh: GhState | null
}): React.JSX.Element {
  const [opened, setOpened] = useState<string | null>(null)
  const current = projects.find((p) => p.path === opened) ?? null

  if (current)
    return (
      <ProjectPage
        project={current}
        link={repoLinks.get(current.slug)}
        back={() => setOpened(null)}
        remove={() => {
          remove(current.path)
          setOpened(null)
        }}
      />
    )

  // Two ways in: create a project from scratch with the AI, or add one from the disk.
  const addButton = (
    <span className="flex items-center gap-2">
      <Button size="sm" variant="outline" className="h-7 text-ui" onClick={openCreate}>
        <FolderPlus />
        {t('creation.open')}
      </Button>
      <Button size="sm" variant="outline" className="h-7 text-ui" onClick={openAdd}>
        <Plus />
        {t('projects.add')}
      </Button>
    </span>
  )

  return (
    <SettingsSection title={t('appSidebar.projects')} action={projects.length > 0 ? addButton : undefined}>
      {gh && (!gh.installed || !gh.connected) && (
        <RowGroup className="mb-3">
          <EmptyRow action={<StateLabel state="error" label={gh.installed ? t('projects.notConnected') : t('settings.absent')} />}>
            {gh.installed ? t('projects.ghLogin') : t('projects.ghInstall')}
          </EmptyRow>
        </RowGroup>
      )}
      <RowGroup>
        {projects.length === 0 && <EmptyRow action={addButton}>{t('projects.none')}</EmptyRow>}
        {projects.map((p) => {
          const l = repoLinks.get(p.slug)
          const moved = p.git.dirty + p.git.ahead + p.git.behind
          return (
            <div key={p.path} className="flex min-h-11 items-center gap-4 pr-3 hover:bg-accent/50">
              <button
                type="button"
                onClick={() => setOpened(p.path)}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-4 py-2 pl-3 text-left outline-none focus-visible:bg-accent"
              >
                <ProjectIcon project={p.path} name={p.name} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-ui font-medium">
                    {p.name}
                    {p.monorepo && <span className="text-note font-normal text-muted-foreground">{t('projects.monorepo')}</span>}
                  </span>
                  <span className="block truncate font-mono text-note text-muted-foreground">{p.slug}</span>
                </span>
                <span className="flex items-center gap-1">
                  {p.scopes.slice(0, 5).map((x) => (
                    <StackLogo key={x.path} stack={x.stacks[0].stack} size={13} />
                  ))}
                  {p.scopes.length > 5 && <span className="text-note text-muted-foreground">+{p.scopes.length - 5}</span>}
                </span>
                <span className="w-56 truncate text-right font-mono text-note text-muted-foreground">
                  {p.git.branch}
                  {moved > 0 && ` · ${t('projects.toPush', { moved })}`}
                  {l?.openIssues ? ` · ${t('projects.issues', { count: l.openIssues })}` : ''}
                </span>
              </button>
              {needsSetup(p.setup) && (
                <span className="flex shrink-0 items-center gap-2">
                  <StateLabel state="todo" label={t('setup.toFinish')} />
                  <Button size="sm" variant="outline" className="h-7 text-ui" onClick={() => resumeSetup(p)}>
                    {t('setup.resume')}
                  </Button>
                </span>
              )}
              <ChevronRight className="size-3.5 shrink-0 text-trait" />
            </div>
          )
        })}
      </RowGroup>
    </SettingsSection>
  )
}
