import { useState } from 'react'
import { ChevronRight, CircleAlert, Plus } from 'lucide-react'
import type { Project, RepoLink, GhState } from '../../shared/types'
import StackLogo from './StackLogo'
import ProjectPage from './ProjectPage'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'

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

  if (projects.length === 0)
    return (
      <div className="mx-auto flex h-full max-w-[560px] flex-col justify-center px-8">
        <h1 className="text-[30px] font-medium leading-tight">Aucun projet pour l&apos;instant</h1>
        <p className="mt-3.5 max-w-[54ch] text-[15px] leading-relaxed text-muted-foreground">
          Un projet, c&apos;est un dépôt GitHub et son dossier sur cette machine. Les tickets
          viendront des issues du dépôt, le travail se fera dans le dossier.
        </p>
        <Button size="lg" onClick={ouvrirAjout} className="mt-7 w-fit">
          <Plus />
          Ajouter mon premier projet
        </Button>
      </div>
    )

  const scopes = projects.reduce((n, p) => n + p.scopes.length, 0)

  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-medium leading-tight">Les projets</h1>
          <p className="mt-2 max-w-[72ch] text-sm leading-relaxed text-muted-foreground">
            {projects.length} projet{projects.length > 1 ? 's' : ''}, {scopes} périmètre
            {scopes > 1 ? 's' : ''}. Les périmètres sont lus sur le disque, pas saisis : chaque
            verdict nomme le fichier qui l&apos;a produit.
          </p>
        </div>
        <Button onClick={ouvrirAjout}>
          <Plus />
          Ajouter un projet
        </Button>
      </div>

      {gh && (!gh.installed || !gh.connected) && (
        <Alert variant="destructive" className="mt-5">
          <CircleAlert />
          <AlertDescription>
            {!gh.installed
              ? "GitHub CLI n'est pas installé. Sans lui, aucun ticket ne peut être lu : installe-le avec « brew install gh »."
              : "GitHub CLI n'est pas connecté. Lance « gh auth login » : sans accès, les dépôts privés restent injoignables."}
          </AlertDescription>
        </Alert>
      )}

      <Card className="mt-6 overflow-hidden py-0">
        <Table>
          <TableBody>
            {projects.map((p) => {
              const l = repoLinks.get(p.slug)
              const bouge = p.git.dirty + p.git.ahead + p.git.behind
              return (
                <TableRow
                  key={p.path}
                  onClick={() => setOpened(p.path)}
                  className="cursor-pointer"
                  tabIndex={0}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setOpened(p.path)}
                >
                  <TableCell className="w-[240px]">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{p.name}</span>
                      {p.monorepo && <Badge variant="secondary">monorepo</Badge>}
                    </div>
                    <code className="font-mono text-[11px] text-muted-foreground">{p.slug}</code>
                  </TableCell>

                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {p.scopes.slice(0, 5).map((s) => (
                        <span key={s.path} className="flex items-center gap-1">
                          <StackLogo stack={s.stack} size={13} />
                        </span>
                      ))}
                      {p.scopes.length > 5 && (
                        <span className="text-[11px] text-muted-foreground">
                          +{p.scopes.length - 5}
                        </span>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="whitespace-nowrap text-right">
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {p.git.branch}
                      {bouge > 0 && ` · ${bouge} à pousser`}
                      {l?.openIssues ? ` · ${l.openIssues} issue${l.openIssues > 1 ? 's' : ''}` : ''}
                    </span>
                  </TableCell>

                  <TableCell className="w-10 text-right text-muted-foreground">
                    <ChevronRight className="size-4" />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}
