import { gitMoves } from '../../shared/format'
import { useEffect, useRef, useState } from 'react'
import {
  Copy,
  FolderOpen,
  GitBranch,
  ImageIcon,
  MoreHorizontal,
  RotateCcw,
  SquareArrowOutUpRight,
  Trash2,
} from '@/components/design/icons'
import { cn } from 'cn'
import type { Project, RepoLink } from '../../shared/types'
import { t } from '../../shared/i18n'
import StackLogo from './StackLogo'
import McpSection from './McpSection'
import ProjectPiece from './ProjectPiece'
import ProjectSecrets from './ProjectSecrets'
import { Banner } from '@/components/design/banner'
import { PIECES } from '../../shared/setupPieces'
import { Box } from '@/components/design/icons'
import { ProjectDecisions, ProjectGlossary, ProjectMemory } from './ProjectDocs'
import ProjectFigmaFiles from './ProjectFigmaFiles'
import { loadFigmaFiles } from './lib/figma'
import { Button } from '@/components/ui/button'
import { desktopSurface } from '@/components/bureau/windows'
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

/**
 * A project's page. A single level of tabs: what must be seen at a glance is in
 * the header, what gets browsed is in the tabs, and what collapses does so in
 * its section. Two stacked tab bars make you lose track of the level you're
 * working on.
 */
/** A project's sections, each an entry of the rail: its tabs are the section's only. */
export type ProjectSection = 'foundation' | 'memory' | 'figma' | 'secrets' | 'mcp'

export default function ProjectPage({
  project,
  section,
  link,
  remove,
}: {
  project: Project
  section: ProjectSection
  link: RepoLink | undefined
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
  const [tab, setTab] = useState<Tab>(
    section === 'foundation' ? 'scopes' : section === 'memory' ? 'memory' : section,
  )
  // The foundation's pieces are the tabs; a banner says when there's none yet, or a setup under way.
  const [f, setF] = useState<Awaited<ReturnType<typeof window.atelier.foundation>> | null>(null)
  // The setup, or its revision: the assistant's window on the desktop, beside this one.
  const setUp = (revision: boolean): void => desktopSurface.current?.openApp(revision ? 'revise' : 'setup', project.path)
  useEffect(() => {
    const read = (): void => {
      void window.atelier.foundation(project.path).then(setF)
    }
    read()
    const timer = setInterval(read, 4000)
    return () => clearInterval(timer)
  }, [project.path])
  const inRepo = f?.source === 'repo'
  // A foundation on the setup's branch, not merged yet.
  const underway = f?.source === 'setup'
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

  const foundationTabs: Tab[] = ['scopes', ...PIECES.filter((p) => !['tidy', 'agents'].includes(p.id)).map((p) => p.id as Tab)]
  const sectionTabs: Tab[] =
    section === 'foundation' ? foundationTabs : section === 'memory' ? ['memory', 'decisions'] : [section]

  return (
    <div className="flex min-h-full flex-col">
      {/* The page's band, as every window's top (langage.md, « Le bureau »): the project's icon — a click or a drop
          changes it —, its name and the section, the facts on one line; the page's gestures on the right. */}
      <header className="bureau-bandeau flex shrink-0 items-center gap-3 px-4 py-3">
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            void uploadIcon(e.dataTransfer.files[0])
          }}
          title={t('projectPage.chooseImage')}
          className="shrink-0 rounded-[var(--bureau-r-popup)] outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <ProjectIcon project={project.path} name={project.name} size={40} />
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
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-baseline gap-1.5">
            <b className="truncate text-[15px] font-semibold text-[var(--bureau-encre)]">{project.name}</b>
            <span className="shrink-0 text-[12px] text-[var(--bureau-encre-pale)]">({t(`appSidebar.${section}`)}{project.monorepo ? ` · ${t('projects.monorepo')}` : ''})</span>
          </span>
          <span className="flex min-w-0 items-center gap-3 overflow-hidden text-[12px] whitespace-nowrap text-[var(--bureau-encre-douce)]">
            <span className="shrink-0">{project.slug}</span>
            <span className="flex min-w-0 items-center gap-1">
              <GitBranch className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{project.git.branch}</span>
              {moved ? ` · ${moved}` : ''}
            </span>
            {link?.openIssues != null && <span>{t('projects.issues', { count: link.openIssues })}</span>}
          </span>
        </span>
        {inRepo && section === 'foundation' && (
          <Button variant="gel" size="sm" className="h-7 gap-1.5 text-[12px]" title={t('projectBanner.reviseHint')} onClick={() => setUp(true)}>
            <Box className="size-3.5" />
            {t('projectBanner.revise')}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="gel" size="icon" className="size-7" aria-label={t('projectPage.actions')}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="bureau-tokens light w-60 rounded-[var(--bureau-r-controle)] text-[12px]">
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
        <p className="flex items-center gap-2 px-4 pt-2 text-[12px] text-[var(--bureau-danger)]">
          <StateIcon state="error" />
          {iconRejection}
        </p>
      )}
      {f && !inRepo && section === 'foundation' && (
        <div className="mx-4 mt-3 overflow-hidden rounded-[var(--bureau-r-controle)] border border-[var(--bureau-ambre-bord)]">
          <Banner
            title={underway ? t('projectBanner.underway') : t('projectBanner.none')}
            detail={underway ? t('projectBanner.underwayDetail') : t('projectBanner.noneDetail')}
            action={
              <Button size="sm" className="h-7 gap-1.5" onClick={() => setUp(false)}>
                <Box className="size-3.5" />
                {underway ? t('projectBanner.resume') : t('projectBanner.start')}
              </Button>
            }
          />
        </div>
      )}
      {sectionTabs.length > 1 && <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="">
        <TabsList>
          {(
            [
              ['scopes', t('projectPage.tabs.scopes'), project.scopes.length],
              ...PIECES.filter((p) => !['tidy', 'agents'].includes(p.id)).map(
                (p) => [p.id as Tab, p.name, null] as const,
              ),
              ['decisions', t('projectDocs.decisionsTab'), decisions],
              ['memory', t('projectDocs.memoryTab'), memories],
              ['secrets', t('projectSecrets.tab'), null],
              ['mcp', t('projectPage.tabs.mcp'), servers],
              ['figma', t('projectPage.tabs.figma'), figmas],
            ] as const
          ).filter(([id]) => sectionTabs.includes(id)).map(([id, label, n]) => (
            <TabsTrigger key={id} value={id}>
              {label}
              {n !== null && <span className="font-normal text-[var(--bureau-encre-pale)]">({n})</span>}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>}
      <div className="flex min-h-0 flex-1 flex-col px-4 py-4">

      {/* The parts as the repo shows them today: detected, never kept in a config. */}
      {tab === 'scopes' && (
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
                <span className="text-note text-muted-foreground">{t(`setup.found.${x.kind}`)}</span>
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

      {tab === 'decisions' && <ProjectDecisions project={project} />}
      {tab === 'memory' && <ProjectMemory project={project} onCount={setMemories} />}

      {tab === 'mcp' && <McpSection repo={project.path} onCount={setServers} />}


      {tab === 'figma' && <ProjectFigmaFiles project={project.path} onCount={setFigmas} />}
      </div>
    </div>
  )
}
