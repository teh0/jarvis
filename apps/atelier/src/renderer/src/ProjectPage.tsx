import { useEffect, useRef, useState } from 'react'
import {
  ChevronRight,
  Copy,
  FolderOpen,
  GitBranch,
  ImageIcon,
  MoreHorizontal,
  RotateCcw,
  SquareArrowOutUpRight,
  Trash2,
} from 'lucide-react'
import { cn } from 'cn'
import type { Project, RepoLink } from '../../shared/types'
import StackLogo from './StackLogo'
import McpSection from './McpSection'
import ProjectSheet from './FicheProjet'
import ProjectFigmaFiles from './FigmaProjet'
import { loadFigmaFiles } from './lib/figma'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { StateLabel, StateIcon } from '@/components/langage/etat'
import { RowGroup, EmptyRow } from '@/components/langage/reglage'
import { ProjectIcon, notifyIconChanged, useProjectIcon } from '@/components/langage/projet'

/**
 * La page d'un projet. Un seul niveau d'onglets : ce qui doit se voir d'un coup
 * est dans l'en-tête, ce qui se parcourt est dans les onglets, et ce qui se
 * replie l'est dans sa section. Deux barres d'onglets empilées font perdre le
 * niveau qu'on manipule.
 */
export default function ProjectPage({
  project,
  link,
  back,
  remove,
}: {
  project: Project
  link: RepoLink | undefined
  back: () => void
  remove: () => void
}): React.JSX.Element {
  const [servers, setServers] = useState(0)
  const [figmas, setFigmas] = useState(0)

  useEffect(() => {
    void window.atelier.readMcp(project.path).then((r) => setServers(Object.keys(r.servers).length))
    void loadFigmaFiles(project.path).then((l) => setFigmas(l.length))
  }, [project.path])

  const moved = project.git.dirty + project.git.ahead + project.git.behind
  const missingSkills = project.scopes.filter((s) => s.skill !== '—' && !s.skillInstalled).length

  const [tab, setTab] = useState<'perimetres' | 'mcp' | 'fiche' | 'figma'>('perimetres')

  // L'image du projet : un fichier qu'on choisit, ou qu'on glisse sur l'icône.
  const icon = useProjectIcon(project.path)
  const fileInput = useRef<HTMLInputElement>(null)
  const [iconRejection, setIconRejection] = useState('')
  const uploadIcon = async (f: File | undefined): Promise<void> => {
    if (!f) return
    const r = await window.atelier.setProjectIcon(project.path, new Uint8Array(await f.arrayBuffer()), f.type)
    setIconRejection(r.ok ? '' : r.reason)
    if (r.ok) notifyIconChanged(project.path)
  }
  const removeIcon = async (): Promise<void> => {
    await window.atelier.removeProjectIcon(project.path)
    setIconRejection('')
    notifyIconChanged(project.path)
  }

  return (
    <div>
      {/* Le fil d'Ariane EST le titre : « Projets › basta », une seule fois. */}
      <header className="flex h-8 items-center gap-2">
        <h2 className="flex min-w-0 flex-1 items-center gap-1 truncate text-page font-semibold">
          <button
            type="button"
            onClick={back}
            className="-mx-1 rounded px-1 font-normal text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Projets
          </button>
          <ChevronRight className="size-3.5 shrink-0 text-trait" aria-hidden />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              void uploadIcon(e.dataTransfer.files[0])
            }}
            title="Choisir une image…"
            className="mx-0.5 rounded-[4px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <ProjectIcon project={project.path} name={project.name} size={20} />
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void uploadIcon(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          {project.name}
          {project.monorepo && <span className="ml-2 text-note font-normal text-muted-foreground">monorepo</span>}
        </h2>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-7" aria-label="Actions sur ce projet">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
              <ImageIcon />
              Choisir une image…
            </DropdownMenuItem>
            {icon?.source === 'image' && (
              <DropdownMenuItem onSelect={() => void removeIcon()}>
                <RotateCcw />
                Reprendre l&apos;icône du dépôt
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(project.path)}>
              <FolderOpen />
              Révéler dans le Finder
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => window.open(`https://github.com/${project.slug}`)}>
              <SquareArrowOutUpRight />
              Ouvrir sur GitHub
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => window.atelier.copyToClipboard(project.path)}>
              <Copy />
              Copier le chemin
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={remove}>
              <Trash2 />
              Retirer de l&apos;atelier
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      {iconRejection !== '' && (
        <p className="flex items-center gap-2 text-ui text-etat-danger-texte">
          <StateIcon state="erreur" />
          {iconRejection}
        </p>
      )}

      {/* Les faits, sur une ligne, comme l'en-tête d'une page d'objet. */}
      <p className="flex min-w-0 items-center gap-3 overflow-hidden whitespace-nowrap font-mono text-note text-muted-foreground">
        <span className="shrink-0">{project.slug}</span>
        <span className="flex min-w-0 items-center gap-1">
          <GitBranch className="size-3 shrink-0 text-trait" aria-hidden />
          <span className="truncate">{project.git.branch}</span>
          {moved ? ` · ${moved} à pousser` : ''}
        </span>
        {/* Les nombres de périmètres et de serveurs sont sur les onglets. */}
        {missingSkills > 0 && <span>{missingSkills} sans skill</span>}
        {link?.openIssues != null && (
          <span>
            {link.openIssues} issue{link.openIssues > 1 ? 's' : ''}
          </span>
        )}
      </p>

      <nav className="mt-4 mb-4 flex h-9 items-stretch gap-0.5 border-b">
        {(
          [
            ['perimetres', 'Périmètres', project.scopes.length],
            ['mcp', 'Connexions', servers],
            ['fiche', 'Fiche', null],
            ['figma', 'Figma', figmas],
          ] as const
        ).map(([id, label, n]) => (
          <div
            key={id}
            className={cn('-mb-px flex items-center border-b-2', tab === id ? 'border-foreground' : 'border-transparent')}
          >
            <button
              type="button"
              aria-current={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                'flex h-7 items-center gap-1.5 rounded px-2 text-ui hover:bg-accent',
                tab === id ? 'font-medium text-foreground' : 'text-muted-foreground',
              )}
            >
              {label}
              {n !== null && <span className="font-mono text-note font-normal text-muted-foreground">{n}</span>}
            </button>
          </div>
        ))}
      </nav>

      {tab === 'perimetres' && (
        <RowGroup>
          {project.scopes.length === 0 && <EmptyRow>Aucun périmètre reconnu.</EmptyRow>}
          {project.scopes.map((x) => (
            <div key={x.path} className={cn('flex h-9 items-center gap-3 px-3', x.isLibrary && 'opacity-60')}>
              <span className="w-40 truncate font-mono text-note">{x.path}</span>
              <span className="flex w-36 items-center gap-2 text-ui">
                <StackLogo stack={x.stack} />
                {x.stack}
              </span>
              <span className="min-w-0 flex-1">
                {x.skill !== '—' &&
                  (x.skillInstalled ? (
                    <span className="font-mono text-note text-muted-foreground">{x.skill}</span>
                  ) : (
                    <span
                      className="flex items-center gap-2"
                      title="Ce skill n'est posé nulle part : un agent ne pourra pas le charger."
                    >
                      <StateLabel state="erreur" label="Absent" />
                      <span className="font-mono text-note text-muted-foreground">{x.skill}</span>
                    </span>
                  ))}
              </span>
              <span className="truncate text-right font-mono text-note text-muted-foreground">{x.evidence}</span>
            </div>
          ))}
        </RowGroup>
      )}

      {tab === 'mcp' && <McpSection repo={project.path} onCount={setServers} />}

      {tab === 'fiche' && <ProjectSheet project={project.path} />}

      {tab === 'figma' && <ProjectFigmaFiles project={project.path} onCount={setFigmas} />}
    </div>
  )
}
