import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import StackLogo from './stackLogo'
import McpSection from './mcp'
import ProjectPiece from './piece'
import ProjectSecrets from './secrets'
import { Banner } from '@/components/ui/banner'
import { PIECES } from '../../../../shared/setupPieces'
import { ProjectDecisions, ProjectGlossary, ProjectMemory } from './docs'
import ProjectFigmaFiles from './figmaFiles'
import { loadFigmaFiles } from '../../lib/figma'
import { Button } from '@/components/ui/button'
import { navigation, type ProjectTool } from '@/lib/navigation'
import { PageHeader } from '@/components/ui/section-header'
import { Row } from '@/components/ui/row'
import { Book, Brain, KeyRound, LogoFigma, Plug, type LucideIcon } from '@/components/ui/icons'
import { Tabs } from '@/components/ui/tabs'
import { EmptyState } from '@/components/ui/empty-state'

/**
 * One of a project's tools, the pane at the right of the project's window: its head — its icon at
 * 20 px, its name in `heading-md`, one grey line of what it holds (`PaneHead`) —, then a single level of text tabs,
 * then the tool. The project itself — its icon, its facts, its gestures — is said once, in the window's header band,
 * never here.
 */
/** The icon of each tool, the column's one, at 20 px in its head. */
const TOOL_ICON: Record<ProjectTool, LucideIcon> = { foundation: Book, memory: Brain, figma: LogoFigma, secrets: KeyRound, mcp: Plug }
/** A project's sections, each an entry of the window's column: its tabs are the section's only. */
export type ProjectSection = ProjectTool

export default function ProjectPage({
  project,
  section,
}: {
  project: Project
  section: ProjectSection
}): React.JSX.Element {
  const [servers, setServers] = useState(0)
  const [figmas, setFigmas] = useState(0)
  useEffect(() => {
    void window.atelier.readMcp(project.path).then((r) => setServers(Object.keys(r.servers).length))
    void loadFigmaFiles(project.path).then((l) => setFigmas(l.length))
  }, [project.path])

  type Tab = 'scopes' | 'guardrails' | 'product' | 'glossary' | 'architecture' | 'signin' | 'release' | 'decisions' | 'memory' | 'secrets' | 'mcp' | 'figma'
  const [tab, setTab] = useState<Tab>(
    section === 'foundation' ? 'scopes' : section === 'memory' ? 'memory' : section,
  )
  // The foundation's pieces are the tabs; a banner says when there's none yet, or a setup under way.
  const [f, setF] = useState<Awaited<ReturnType<typeof window.atelier.foundation>> | null>(null)
  // The setup, or its revision: the assistant's window on the desktop, beside this one.
  const setUp = (revision: boolean): void => navigation.current?.openApp(revision ? 'revise' : 'setup', project.path)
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

  const foundationTabs: Tab[] = ['scopes', ...PIECES.filter((p) => !['tidy', 'agents'].includes(p.id)).map((p) => p.id as Tab)]
  const sectionTabs: Tab[] =
    section === 'foundation' ? foundationTabs : section === 'memory' ? ['memory', 'decisions'] : [section]

  // The MCP library holds its own page — its sections, its bar to ask me at the bottom —, under the shell's head alone.
  if (section === 'mcp') return <McpSection repo={project.path} onCount={setServers} />

  return (
    <div className="flex min-h-full flex-col">
      {/* The pane's head: the tool's icon and name, one grey line of what it holds; 'Revise' when the foundation can be. */}
      <PageHeader
        icon={TOOL_ICON[section]}
        title={t(`appSidebar.${section}`)}
        lead={t(`projectWindow.lead.${section}`)}
        right={
          inRepo && section === 'foundation' ? (
            <Button variant="secondary" size="sm" title={t('projectBanner.reviseHint')} onClick={() => setUp(true)}>
              {t('projectBanner.revise')}
            </Button>
          ) : undefined
        }
      />
      {f && !inRepo && section === 'foundation' && (
        <div className="mx-4 mt-4 overflow-hidden rounded-card border border-warning/45">
          <Banner
            title={underway ? t('projectBanner.underway') : t('projectBanner.none')}
            detail={underway ? t('projectBanner.underwayDetail') : t('projectBanner.noneDetail')}
            action={
              <Button size="sm" className="h-7" onClick={() => setUp(false)}>
                {underway ? t('projectBanner.resume') : t('projectBanner.start')}
              </Button>
            }
          />
        </div>
      )}
      {/* On the window's surface, under the pane's head: the band's surface belongs to the window's header alone. */}
      {sectionTabs.length > 1 && (
        <nav className="flex h-9 shrink-0 items-center border-b border-subtle px-2">
          <Tabs
            label={t('projectPage.sections')}
            value={tab}
            onChange={setTab}
            tabs={(
              [
                ['scopes', t('projectPage.tabs.scopes'), project.scopes.length],
                ...PIECES.filter((p) => !['tidy', 'agents'].includes(p.id)).map(
                  (p) => [p.id as Tab, p.name, undefined] as const,
                ),
                ['decisions', t('projectDocs.decisionsTab'), decisions],
                ['memory', t('projectDocs.memoryTab'), memories],
                ['secrets', t('projectSecrets.tab'), undefined],
                ['mcp', t('projectPage.tabs.mcp'), servers],
                ['figma', t('projectPage.tabs.figma'), figmas],
              ] as const
            ).filter(([id]) => sectionTabs.includes(id)).map(([id, name, count]) => ({ id, name, count: count ?? undefined }))}
          />
        </nav>
      )}
      <div className="flex min-h-0 flex-1 flex-col px-4 py-4">

      {/* The parts as the repo shows them today: detected, never kept in a config; rows without a rule between them. */}
      {tab === 'scopes' && (
        <div className="-mx-2 flex flex-col">
          {project.scopes.length === 0 && <EmptyState inline className="px-3">{t('projectPage.noScopes')}</EmptyState>}
          {project.scopes.map((x) => (
            <Row key={x.path} variant="pane" as="div" className={cn(x.kind !== 'app' && 'opacity-60')}>
              <span className="flex w-40 min-w-0 items-baseline gap-2">
                <span className="truncate font-mono text-xs">{x.path}</span>
                {x.kind !== 'app' && (
                  <span className="shrink-0 text-xs text-muted" title={x.kindEvidence ?? undefined}>
                    {t(`projectPage.kind.${x.kind}`)}
                  </span>
                )}
              </span>
              <span className="flex w-36 min-w-0 items-center gap-2 text-sm">
                {x.stacks.map((h) => (
                  <StackLogo key={h.stack} stack={h.stack} />
                ))}
                <span className="truncate">{x.stacks.map((h) => h.stack).join(' + ')}</span>
              </span>
              <span className="flex min-w-0 flex-1 items-center gap-3">
                <span className="text-xs text-muted">{t(`setup.found.${x.kind}`)}</span>
              </span>
              <span className="truncate text-right font-mono text-xs text-muted">
                {[...x.stacks.map((h) => h.evidence), x.kindEvidence].filter(Boolean).join(' · ')}
              </span>
            </Row>
          ))}
        </div>
      )}

      {tab === 'glossary' && <ProjectGlossary project={project} />}

      {tab === 'secrets' && <ProjectSecrets project={project} />}

      {PIECES.filter((p) => p.id === tab && p.id !== 'glossary').map((p) => (
        <ProjectPiece key={p.id} project={project} piece={p} settled={inRepo} />
      ))}

      {tab === 'decisions' && <ProjectDecisions project={project} />}
      {tab === 'memory' && <ProjectMemory project={project} onCount={setMemories} />}


      {tab === 'figma' && <ProjectFigmaFiles project={project.path} onCount={setFigmas} />}
      </div>
    </div>
  )
}
