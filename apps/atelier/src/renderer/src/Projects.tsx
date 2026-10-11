import { useState } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import type { Project, RepoLink, GhState } from '../../shared/types'
import StackLogo from './StackLogo'
import ProjectPage from './ProjectPage'
import { Button } from '@/components/ui/button'
import { StateLabel } from '@/components/langage/etat'
import { RowGroup, EmptyRow, SettingsSection } from '@/components/langage/reglage'
import { ProjectIcon } from '@/components/langage/projet'

export default function Projects({
  projects,
  openAdd: openAdd,
  remove,
  repoLinks,
  gh,
}: {
  projects: Project[]
  openAdd: () => void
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

  const addButton = (
    <Button size="sm" variant="outline" className="h-7 text-ui" onClick={openAdd}>
      <Plus />
      Ajouter un projet…
    </Button>
  )

  return (
    <SettingsSection title="Projets" action={projects.length > 0 ? addButton : undefined}>
      {gh && (!gh.installed || !gh.connected) && (
        <RowGroup className="mb-3">
          <EmptyRow action={<StateLabel state="erreur" label={gh.installed ? 'Non connecté' : 'Absent'} />}>
            {gh.installed ? 'GitHub CLI : lance « gh auth login ».' : 'GitHub CLI : installe-le avec « brew install gh ».'}
          </EmptyRow>
        </RowGroup>
      )}
      <RowGroup>
        {projects.length === 0 && <EmptyRow action={addButton}>Aucun projet.</EmptyRow>}
        {projects.map((p) => {
          const l = repoLinks.get(p.slug)
          const moved = p.git.dirty + p.git.ahead + p.git.behind
          return (
            <button
              key={p.path}
              type="button"
              onClick={() => setOpened(p.path)}
              className="flex min-h-11 w-full items-center gap-4 px-3 py-2 text-left outline-none hover:bg-accent/50 focus-visible:bg-accent"
            >
              <ProjectIcon project={p.path} name={p.name} size={28} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-ui font-medium">
                  {p.name}
                  {p.monorepo && <span className="text-note font-normal text-muted-foreground">monorepo</span>}
                </span>
                <span className="block truncate font-mono text-note text-muted-foreground">{p.slug}</span>
              </span>
              <span className="flex items-center gap-1">
                {p.scopes.slice(0, 5).map((x) => (
                  <StackLogo key={x.path} stack={x.stack} size={13} />
                ))}
                {p.scopes.length > 5 && <span className="text-note text-muted-foreground">+{p.scopes.length - 5}</span>}
              </span>
              <span className="w-56 truncate text-right font-mono text-note text-muted-foreground">
                {p.git.branch}
                {moved > 0 && ` · ${moved} à pousser`}
                {l?.openIssues ? ` · ${l.openIssues} issue${l.openIssues > 1 ? 's' : ''}` : ''}
              </span>
              <ChevronRight className="size-3.5 shrink-0 text-trait" />
            </button>
          )
        })}
      </RowGroup>
    </SettingsSection>
  )
}
