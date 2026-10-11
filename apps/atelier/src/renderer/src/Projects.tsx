import { useState } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import type { Project, RepoLink, GhState } from '../../shared/types'
import StackLogo from './StackLogo'
import ProjectPage from './ProjectPage'
import { Button } from '@/components/ui/button'
import { Etat } from '@/components/langage/etat'
import { Cadre, LigneVide, SectionReglage } from '@/components/langage/reglage'
import { IconeProjet } from '@/components/langage/projet'

export default function Projects({
  projects,
  ouvrirAjout,
  remove,
  repoLinks,
  gh,
}: {
  projects: Project[]
  ouvrirAjout: () => void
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

  const ajouter = (
    <Button size="sm" variant="outline" className="h-7 text-ui" onClick={ouvrirAjout}>
      <Plus />
      Ajouter un projet…
    </Button>
  )

  return (
    <SectionReglage titre="Projets" action={projects.length > 0 ? ajouter : undefined}>
      {gh && (!gh.installed || !gh.connected) && (
        <Cadre className="mb-3">
          <LigneVide action={<Etat etat="erreur" libelle={gh.installed ? 'Non connecté' : 'Absent'} />}>
            {gh.installed ? 'GitHub CLI : lance « gh auth login ».' : 'GitHub CLI : installe-le avec « brew install gh ».'}
          </LigneVide>
        </Cadre>
      )}
      <Cadre>
        {projects.length === 0 && <LigneVide action={ajouter}>Aucun projet.</LigneVide>}
        {projects.map((p) => {
          const l = repoLinks.get(p.slug)
          const bouge = p.git.dirty + p.git.ahead + p.git.behind
          return (
            <button
              key={p.path}
              type="button"
              onClick={() => setOpened(p.path)}
              className="flex min-h-11 w-full items-center gap-4 px-3 py-2 text-left outline-none hover:bg-accent/50 focus-visible:bg-accent"
            >
              <IconeProjet projet={p.path} nom={p.name} taille={28} />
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
                {bouge > 0 && ` · ${bouge} à pousser`}
                {l?.openIssues ? ` · ${l.openIssues} issue${l.openIssues > 1 ? 's' : ''}` : ''}
              </span>
              <ChevronRight className="size-3.5 shrink-0 text-trait" />
            </button>
          )
        })}
      </Cadre>
    </SectionReglage>
  )
}
