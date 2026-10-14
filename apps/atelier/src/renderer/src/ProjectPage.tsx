import { gitMoves } from '../../shared/format'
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
import { t } from '../../shared/i18n'
import StackLogo from './StackLogo'
import McpSection from './McpSection'
import ProjectParts from './ProjectParts'
import ProjectPiece from './ProjectPiece'
import ProjectSecrets from './ProjectSecrets'
import SetupView from './SetupView'
import { Banner } from '@/components/design/banner'
import { PIECES, SETUP_PIECES, type SetupState } from '../../shared/setupPieces'
import { Sparkles } from 'lucide-react'
import { ProjectDecisions, ProjectGlossary, ProjectMemory } from './ProjectDocs'
import ProjectFigmaFiles from './ProjectFigmaFiles'
import { loadFigmaFiles } from './lib/figma'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { StateIcon } from '@/components/design/state'
import { RowGroup, EmptyRow } from '@/components/design/settings'
import { ProjectIcon, notifyIconChanged, useProjectIcon } from '@/components/design/projectIcon'

/**
 * A project's page. A single level of tabs: what must be seen at a glance is in
 * the header, what gets browsed is in the tabs, and what collapses does so in
 * its section. Two stacked tab bars make you lose track of the level you're
 * working on.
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

  const moved = gitMoves(project.git)

  type Tab = 'scopes' | 'guardrails' | 'product' | 'glossary' | 'architecture' | 'signin' | 'release' | 'decisions' | 'memory' | 'secrets' | 'mcp' | 'figma'
  const [tab, setTab] = useState<Tab>('scopes')
  // The foundation's pieces are the tabs; a banner says when there's none yet, or a setup under way.
  const [f, setF] = useState<Awaited<ReturnType<typeof window.atelier.foundation>> | null>(null)
  const [setupState, setSetupState] = useState<SetupState | null>(null)
  const [setupOpen, setSetupOpen] = useState<{ revision: boolean } | null>(null)
  useEffect(() => {
    const read = (): void => {
      void window.atelier.foundation(project.path).then(setF)
      void window.atelier.setupView.state(project.path).then(setSetupState)
    }
    read()
    const timer = setInterval(read, 4000)
    return () => clearInterval(timer)
  }, [project.path])
  const inRepo = f?.source === 'repo'
  const done = setupState?.statuses.filter((x) => x === 'done').length ?? 0
  const underway = !inRepo && (setupState?.statuses.some((x) => x !== 'todo') ?? false)
  const [decisions, setDecisions] = useState<number | null>(null)
  useEffect(() => {
    void window.atelier.decisions(project.path).then((l) => setDecisions(l.length))
  }, [project.path])
  const [memories, setMemories] = useState<number | null>(null)
  useEffect(() => {
    void window.atelier.memories?.(project.path).then((l) => setMemories(l.length))
  }, [project.path])

  // The project's image: a file you pick, or drop onto the icon.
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
      {/* The breadcrumb IS the title: « Projets › basta », just once. */}
      <header className="flex h-8 items-center gap-2">
        <h2 className="flex min-w-0 flex-1 items-center gap-1 truncate text-page font-semibold">
          <button
            type="button"
            onClick={back}
            className="-mx-1 rounded px-1 font-normal text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            {t('appSidebar.projects')}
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
            title={t('projectPage.chooseImage')}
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
          {project.monorepo && <span className="ml-2 text-note font-normal text-muted-foreground">{t('projects.monorepo')}</span>}
        </h2>
        {inRepo && (
          <Button
            variant="outline"
            size="sm"
            className="h-7 gap-1.5"
            title={t('projectBanner.reviseHint')}
            onClick={() => setSetupOpen({ revision: true })}
          >
            <Sparkles className="size-3.5" />
            {t('projectBanner.revise')}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-7" aria-label={t('projectPage.actions')}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
              <ImageIcon />
              {t('projectPage.chooseImage')}
            </DropdownMenuItem>
            {icon?.source === 'image' && (
              <DropdownMenuItem onSelect={() => void removeIcon()}>
                <RotateCcw />
                {t('projectPage.repoIcon')}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(project.path)}>
              <FolderOpen />
              {t('projectPage.reveal')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => window.open(`https://github.com/${project.slug}`)}>
              <SquareArrowOutUpRight />
              {t('projectPage.openGitHub')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => window.atelier.copyToClipboard(project.path)}>
              <Copy />
              {t('projectPage.copyPath')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={remove}>
              <Trash2 />
              {t('projectPage.remove')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      {iconRejection !== '' && (
        <p className="flex items-center gap-2 text-ui text-etat-danger-texte">
          <StateIcon state="error" />
          {iconRejection}
        </p>
      )}

      {/* The facts, on one line, like an object page's header. */}
      <p className="flex min-w-0 items-center gap-3 overflow-hidden whitespace-nowrap font-mono text-note text-muted-foreground">
        <span className="shrink-0">{project.slug}</span>
        <span className="flex min-w-0 items-center gap-1">
          <GitBranch className="size-3 shrink-0 text-trait" aria-hidden />
          <span className="truncate">{project.git.branch}</span>
          {moved ? ` · ${moved}` : ''}
        </span>
        {/* Scope and server counts are on the tabs. */}
        {link?.openIssues != null && (
          <span>
            {t('projects.issues', { count: link.openIssues })}
          </span>
        )}
      </p>

      {f && !inRepo && (
        <div className="mt-4 overflow-hidden rounded-md border">
          <Banner
            title={underway ? t('projectBanner.underway') : t('projectBanner.none')}
            detail={underway ? t('projectBanner.underwayDetail', { done, total: SETUP_PIECES.length }) : t('projectBanner.noneDetail')}
            action={
              <Button size="sm" className="h-7 gap-1.5" onClick={() => setSetupOpen({ revision: false })}>
                <Sparkles className="size-3.5" />
                {underway ? t('projectBanner.resume') : t('projectBanner.start')}
              </Button>
            }
          />
        </div>
      )}

      <nav className="mt-4 mb-4 flex h-9 items-stretch gap-0.5 overflow-x-auto border-b">
        {(
          [
            ['scopes', t('projectPage.tabs.scopes'), f?.foundation?.parts.length ?? project.scopes.length],
            ...PIECES.filter((p) => !['parts', 'tidy', 'agents'].includes(p.id)).map(
              (p) => [p.id as Tab, p.name, null] as const,
            ),
            ['decisions', t('projectDocs.decisionsTab'), decisions],
            ['memory', t('projectDocs.memoryTab'), memories],
            ['secrets', t('projectSecrets.tab'), null],
            ['mcp', t('projectPage.tabs.mcp'), servers],
            ['figma', t('projectPage.tabs.figma'), figmas],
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

      {tab === 'scopes' && f?.foundation && <ProjectParts parts={f.foundation.parts} />}

      {tab === 'scopes' && !f?.foundation && (
        <RowGroup>
          {project.scopes.length === 0 && <EmptyRow>{t('projectPage.noScopes')}</EmptyRow>}
          {project.scopes.map((x) => (
            <div key={x.path} className={cn('flex h-9 items-center gap-3 px-3', x.kind !== 'app' && 'opacity-60')}>
              <span className="flex w-40 min-w-0 items-baseline gap-2">
                <span className="truncate font-mono text-note">{x.path}</span>
                {x.kind !== 'app' && (
                  <span className="shrink-0 text-note text-muted-foreground" title={x.kindEvidence ?? undefined}>
                    {t(`projectPage.kind.${x.kind}`)}
                  </span>
                )}
              </span>
              <span className="flex w-36 min-w-0 items-center gap-2 text-ui">
                {x.stacks.map((h) => (
                  <StackLogo key={h.stack} stack={h.stack} />
                ))}
                <span className="truncate">{x.stacks.map((h) => h.stack).join(' + ')}</span>
              </span>
              <span className="flex min-w-0 flex-1 items-center gap-3">
                {/* Stack skills are set aside (« Skills, MCP et architecture »): the
                    row says what the folder is for, and an installed skill as a reminder. */}
                <span className="text-note text-muted-foreground">{t(`setup.found.${x.kind}`)}</span>
                {x.stacks
                  .filter((h) => h.skill !== '—' && h.skillInstalled)
                  .map((h) => (
                    <span key={h.stack} className="font-mono text-note text-muted-foreground">{h.skill}</span>
                  ))}
              </span>
              <span className="truncate text-right font-mono text-note text-muted-foreground">
                {[...x.stacks.map((h) => h.evidence), x.kindEvidence].filter(Boolean).join(' · ')}
              </span>
            </div>
          ))}
        </RowGroup>
      )}

      {tab === 'glossary' && <ProjectGlossary project={project} />}

      {tab === 'secrets' && <ProjectSecrets project={project} />}

      {PIECES.filter((p) => p.id === tab && p.id !== 'glossary').map((p) => (
        <ProjectPiece key={p.id} project={project} piece={p} settled={inRepo} />
      ))}

      {setupOpen && <SetupView project={project} revision={setupOpen.revision} onClose={() => setSetupOpen(null)} />}

      {tab === 'decisions' && <ProjectDecisions project={project} />}
      {tab === 'memory' && <ProjectMemory project={project} onCount={setMemories} />}

      {tab === 'mcp' && <McpSection repo={project.path} onCount={setServers} />}


      {tab === 'figma' && <ProjectFigmaFiles project={project.path} onCount={setFigmas} />}
    </div>
  )
}
