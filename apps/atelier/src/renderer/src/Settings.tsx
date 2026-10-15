import { useEffect, useState } from 'react'
import { ArrowLeft, Brain, Check, ChevronDown, ChevronRight, PenLine } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { GhState, Survey } from '../../shared/types'
import { setDefaultEditor, useEditors } from './lib/editors'
import { STACKS } from '../../shared/stacks'
import { skillGroups } from '../../shared/skills'
import type { SkillNode } from '../../shared/skillMap'
import { t } from '../../shared/i18n'
import GitHubAccount from './GitHubAccount'
import FigmaAccounts from './FigmaAccounts'
import McpInventory from './McpInventory'
import StackLogo from './StackLogo'
import PathChip from './PathChip'
import { useTheme, type Theme } from '@/components/theme'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TEMPLATES, type TicketType } from '../../shared/templates'
import { cn } from 'cn'
import { PageContainer } from '@/components/design/page'
import { StateLabel } from '@/components/design/state'
import { TypeIcon } from '@/components/design/type'
import { RowGroup, SettingsRow, EmptyRow, SettingsSection, Segments } from '@/components/design/settings'
import { newer, type UpdateState } from '../../shared/update'
import { StateIcon } from '@/components/design/state'
import { SESSION_KINDS, type Effort, type ModelChoice, type PhaseAgent, type PhaseAgents, type SessionAgents } from '../../shared/models'
import { PHASES } from '../../shared/phases'

type SectionId =
  | 'mcp'
  | 'appearance'
  | 'github'
  | 'figma'
  | 'skills'
  | 'prompts'
  | 'folders'
  | 'editors'
  | 'jarvis'
  | 'agents'

const SECTIONS: { id: SectionId; title: string; group: string }[] = [
  { id: 'appearance', title: t('settings.sections.appearance'), group: t('settings.groups.atelier') },
  { id: 'jarvis', title: t('settings.sections.jarvis'), group: t('settings.groups.atelier') },
  { id: 'github', title: t('settings.sections.github'), group: t('settings.groups.accounts') },
  { id: 'figma', title: t('settings.sections.figma'), group: t('settings.groups.accounts') },
  { id: 'agents', title: t('settings.sections.agents'), group: t('settings.groups.agents') },
  { id: 'skills', title: t('settings.sections.skills'), group: t('settings.groups.agents') },
  { id: 'prompts', title: t('settings.sections.prompts'), group: t('settings.groups.agents') },
  { id: 'mcp', title: t('settings.sections.mcp'), group: t('settings.groups.agents') },
  { id: 'folders', title: t('settings.sections.folders'), group: t('settings.groups.machine') },
  { id: 'editors', title: t('settings.sections.editors'), group: t('settings.groups.machine') },
]

/** Data pages: the wide page container. */
const FULL_WIDTH_SECTIONS: SectionId[] = ['mcp']

export default function Settings({
  onClose,
  gh,
  reloadGh,
  reloadProjects,
  survey,
}: {
  onClose: () => void
  gh: GhState | null
  reloadGh: () => void
  reloadProjects: () => void
  /** the MCP servers of every project, read from their .mcp.json */
  survey: Survey | null
}): React.JSX.Element {
  const [section, setSection] = useState<SectionId>('appearance')
  const groups = [...new Set(SECTIONS.map((s) => s.group))]

  return (
    <div className="flex min-h-0 flex-1">
      {/* Settings navigation, Linear style: compact, groups in gray, one
          28 px entry per section. */}
      <nav className="flex w-[200px] shrink-0 flex-col gap-3 border-r bg-sidebar px-2 py-2" aria-label={t('settings.nav')}>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 items-center gap-2 rounded-md px-2 text-ui text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          {t('settings.title')}
        </button>
        {groups.map((g) => (
          <div key={g} className="flex flex-col">
            <span className="flex h-6 items-center px-2 text-note text-muted-foreground">{g}</span>
            {SECTIONS.filter((x) => x.group === g).map((x) => (
              <button
                key={x.id}
                type="button"
                aria-current={x.id === section}
                onClick={() => setSection(x.id)}
                className={cn(
                  'flex h-7 items-center rounded-md px-2 text-left text-ui outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring/50',
                  x.id === section ? 'bg-sidebar-accent font-medium text-foreground' : 'text-sidebar-foreground',
                )}
              >
                {x.title}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <main className="min-h-0 flex-1 overflow-y-auto">
        {/* The page container every page shares; a data page (the MCP inventory) gets the wide one. */}
        <PageContainer wide={FULL_WIDTH_SECTIONS.includes(section)}>
          {section === 'mcp' &&
            (survey ? <McpInventory inv={survey} /> : <p className="text-ui text-muted-foreground">{t('app.loadingMcp')}</p>)}
          {section === 'appearance' && <AppearanceSection />}
          {section === 'github' && (
            <SettingsSection title={t('settings.sections.github')}>
              <GitHubAccount gh={gh} reload={reloadGh} />
            </SettingsSection>
          )}
          {section === 'figma' && (
            <SettingsSection title={t('settings.sections.figma')}>
              <FigmaAccounts />
            </SettingsSection>
          )}
          {section === 'agents' && <AgentsSection />}
          {section === 'skills' && <SkillsSection />}
          {section === 'prompts' && <Prompts />}
          {section === 'folders' && (
            <>
              <FoldersSection reloadProjects={reloadProjects} />
              <WorktreesSection />
            </>
          )}
          {section === 'editors' && <EditorsSection />}
          {section === 'jarvis' && <JarvisSection />}
        </PageContainer>
      </main>
    </div>
  )
}

function AppearanceSection(): React.JSX.Element {
  const { theme, persist } = useTheme()
  return (
    <SettingsSection title={t('settings.sections.appearance')}>
      <RowGroup>
        <SettingsRow label={t('settings.appearance.theme')} description={t('settings.appearance.themeHelp')}>
          <Segments
            label={t('settings.appearance.theme')}
            value={theme}
            options={[
              { id: 'light', name: t('theme.light') },
              { id: 'dark', name: t('theme.dark') },
              { id: 'system', name: t('settings.appearance.system') },
            ]}
            onChoose={(v: Theme) => persist(v)}
          />
        </SettingsRow>
      </RowGroup>
    </SettingsSection>
  )
}

/**
 * Who works with which model: the sessions Jarvis launches (a ticket's, a discussion, a release, the
 * setup), then the subagents a ticket's session sends for each phase. The models are the account's
 * own list; the effort, what each model accepts. Fable plans by default.
 */
function AgentsSection(): React.JSX.Element {
  const [phases, setPhases] = useState<PhaseAgents | null>(null)
  const [sessions, setSessions] = useState<SessionAgents | null>(null)
  const [models, setModels] = useState<ModelChoice[] | null>(null)
  useEffect(() => {
    void window.atelier.phaseAgents().then(setPhases)
    void window.atelier.sessionAgents().then(setSessions)
    void window.atelier.models().then(setModels)
  }, [])
  return (
    <>
      <SettingsSection title={t('settings.agents.sessions')}>
        <p className="mb-3 text-ui text-muted-foreground">{t('settings.agents.sessionsHelp')}</p>
        <RowGroup>
          {SESSION_KINDS.map((k) => (
            <SettingsRow key={k} label={t(`settings.agents.session.${k}.label`)} description={t(`settings.agents.session.${k}.help`)}>
              {sessions && (
                <AgentChoice
                  agent={sessions[k]}
                  models={models}
                  onChange={(a) => void window.atelier.setSessionAgents({ [k]: a }).then(setSessions)}
                />
              )}
            </SettingsRow>
          ))}
        </RowGroup>
      </SettingsSection>
      <SettingsSection title={t('settings.agents.phases')}>
        <p className="mb-3 text-ui text-muted-foreground">{t('settings.agents.phasesHelp')}</p>
        <RowGroup>
          {PHASES.map((p) => (
            <SettingsRow key={p.step} label={p.label} description={t(`settings.agents.phase.${p.step}`)}>
              {phases && (
                <AgentChoice
                  agent={phases[p.step]}
                  models={models}
                  onChange={(a) => void window.atelier.setPhaseAgents({ [p.step]: a }).then(setPhases)}
                />
              )}
            </SettingsRow>
          ))}
        </RowGroup>
      </SettingsSection>
    </>
  )
}

/** A model, from the account's list, and its effort when the model has one. */
function AgentChoice({
  agent,
  models,
  onChange,
}: {
  agent: PhaseAgent
  models: ModelChoice[] | null
  onChange: (a: PhaseAgent) => void
}): React.JSX.Element {
  const model = models?.find((m) => m.value === agent.model)
  const efforts = model?.efforts ?? []
  return (
    <div className="flex items-center gap-2">
      {efforts.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui text-muted-foreground" title={t('settings.agents.effort')}>
              <Brain className="size-3.5" />
              {t(`settings.agents.efforts.${agent.effort || 'auto'}`)}
              <ChevronDown className="size-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {(['', ...efforts] as (Effort | '')[]).map((e) => (
              <DropdownMenuItem key={e || 'auto'} onSelect={() => onChange({ model: agent.model, effort: e })} className="justify-between gap-6">
                {t(`settings.agents.efforts.${e || 'auto'}`)}
                {e === agent.effort && <Check className="size-3.5" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="h-7 w-[150px] justify-between gap-2 text-ui">
            <span className="truncate">{model?.name ?? agent.model}</span>
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-[360px] w-72 overflow-y-auto">
          {models === null && <div className="px-2 py-1.5 text-note text-muted-foreground">{t('settings.agents.loading')}</div>}
          {models?.map((m) => (
            <DropdownMenuItem
              key={m.value}
              onSelect={() => onChange({ model: m.value, effort: m.efforts.includes(agent.effort as Effort) ? agent.effort : '' })}
              className="flex items-start gap-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-ui">{m.name}</span>
                <span className="block text-note text-muted-foreground">{m.description}</span>
              </span>
              {m.value === agent.model && <Check className="mt-0.5 size-3.5 shrink-0" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

/**
 * Jarvis's skills in layers, from brain (Theo, 2026-10-15): what brain names, then what each of
 * them has under it — read from the skills, so it says what they really load. A doc, not a setting.
 */
function SkillMapSection(): React.JSX.Element {
  const [map, setMap] = useState<SkillNode | null | undefined>(undefined)
  useEffect(() => {
    void window.atelier.skillMap().then(setMap)
  }, [])
  // The skills that hold others first: they are the map's structure; the single ones after.
  const top = map ? [...map.children].sort((x, y) => Number(y.children.length > 0) - Number(x.children.length > 0)) : []
  return (
    <SettingsSection title={t('settings.skills.mapTitle')}>
      {map === undefined ? (
        <RowGroup>
          <EmptyRow>{t('settings.reading')}</EmptyRow>
        </RowGroup>
      ) : map === null ? (
        <RowGroup>
          <EmptyRow>{t('settings.skills.mapNone')}</EmptyRow>
        </RowGroup>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <span className="rounded-md border bg-card px-3 py-1.5 text-ui font-semibold" title={map.description}>
            {map.name}
          </span>
          <span className="h-3 w-px bg-border" />
          <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-2">
            {top.map((n) => (
              <div key={n.name} className={cn('rounded-md border px-3 py-2', n.children.length > 0 && 'row-span-2 bg-card')} title={n.description}>
                <span className="text-ui font-medium">{n.name}</span>
                {n.children.length > 0 && (
                  <ul className="mt-1.5 flex flex-col gap-0.5 border-l pl-2.5">
                    {n.children.map((c) => (
                      <li key={c.name} className="text-ui text-muted-foreground" title={c.description}>
                        {c.name}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </SettingsSection>
  )
}

function SkillsSection(): React.JSX.Element {
  const [installedSkills, setInstalledSkills] = useState<{ name: string; origin: string }[] | null>(null)
  useEffect(() => {
    window.atelier.installedSkills().then(setInstalledSkills)
  }, [])

  const [tab, setTab] = useState<string | null>(null)
  const personal = t('skills.personal')
  const groups = skillGroups(installedSkills ?? [], personal)
  const current = groups.find((g) => g.id === tab) ?? groups[0]
  const installedNames = new Set((installedSkills ?? []).map((s) => s.name))
  const missing = Object.entries(STACKS).filter(([, f]) => f.skill !== '—' && !installedNames.has(f.skill))

  return (
    <>
      <SkillMapSection />
      {missing.length > 0 && (
        <SettingsSection title={t('settings.skills.missingTitle')}>
          <RowGroup>
            {missing.map(([stack, f]) => (
              <SettingsRow
                key={stack}
                label={
                  <span className="flex items-center gap-2">
                    <StackLogo stack={stack} size={14} />
                    {stack}
                  </span>
                }
                description={<span className="font-mono">{f.skill}</span>}
              >
                <StateLabel state="error" label={t('settings.absent')} />
              </SettingsRow>
            ))}
          </RowGroup>
        </SettingsSection>
      )}
      <SettingsSection title={t('settings.skills.installedTitle')}>
        {/* One tab per origin: yours, then each plugin, the largest first. */}
        {groups.length > 1 && (
          <nav className="mb-3 flex h-9 items-stretch gap-0.5 overflow-x-auto border-b [scrollbar-width:none]">
            {groups.map((g) => (
              <div key={g.id} className={cn('-mb-px flex shrink-0 items-center border-b-2', current?.id === g.id ? 'border-foreground' : 'border-transparent')}>
                <button
                  type="button"
                  aria-current={current?.id === g.id}
                  onClick={() => setTab(g.id)}
                  className={cn(
                    'flex h-7 items-center gap-1.5 rounded px-2 text-ui hover:bg-accent',
                    current?.id === g.id ? 'font-medium text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {g.id === personal ? t('settings.skills.yours') : g.id}
                  <span className="font-mono text-note font-normal text-muted-foreground">{g.skills.length}</span>
                </button>
              </div>
            ))}
          </nav>
        )}
        <RowGroup>
          {(current?.skills ?? []).map((s) => (
            <SettingsRow key={s.name} label={s.name} mono>
              {s.origin !== current?.id && <span className="text-note text-muted-foreground">{s.origin}</span>}
            </SettingsRow>
          ))}
          {installedSkills && installedSkills.length === 0 && <EmptyRow>{t('settings.skills.none')}</EmptyRow>}
          {!installedSkills && <EmptyRow>{t('settings.reading')}</EmptyRow>}
        </RowGroup>
      </SettingsSection>
    </>
  )
}

function FoldersSection({ reloadProjects }: { reloadProjects: () => void }): React.JSX.Element {
  const [roots, setRoots] = useState<string[] | null>(null)
  const [adding, setAdding] = useState('')
  useEffect(() => {
    window.atelier.roots().then(setRoots)
  }, [])

  const persist = (l: string[]): void => {
    window.atelier.setRoots(l).then((r) => {
      setRoots(r)
      reloadProjects()
    })
  }

  return (
    <SettingsSection title={t('settings.folders.title')}>
      <RowGroup>
        {(roots ?? []).map((r) => (
          <SettingsRow key={r} label={<PathChip path={r} />}>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-ui"
              onClick={() => persist((roots ?? []).filter((x) => x !== r))}
            >
              {t('settings.folders.remove')}
            </Button>
          </SettingsRow>
        ))}
        {roots && roots.length === 0 && <EmptyRow>{t('settings.folders.none')}</EmptyRow>}
        {!roots && <EmptyRow>{t('settings.reading')}</EmptyRow>}
        <form
          className="flex items-center gap-2 px-3 py-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!adding.trim()) return
            persist([...(roots ?? []), adding.trim()])
            setAdding('')
          }}
        >
          <Input
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
            placeholder={t('settings.folders.placeholder')}
            aria-label={t('settings.folders.toAdd')}
            className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
          />
          <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!adding.trim()}>
            {t('settings.add')}
          </Button>
        </form>
      </RowGroup>
    </SettingsSection>
  )
}

/**
 * Where worktrees go, and what a fresh worktree carries over. It's a machine
 * matter, not a product one: everyone keeps their code where they like.
 * `git worktree add` only lays down tracked files; `.env*` files are always
 * carried over, the rest is added here.
 */
function WorktreesSection(): React.JSX.Element {
  const [value, setValue] = useState('')
  const [effective, setEffective] = useState('')
  const [dirty, setDirty] = useState(false)
  const [carryOver, setCarryOver] = useState('')
  const [carryOverDirty, setCarryOverDirty] = useState(false)

  useEffect(() => {
    void window.atelier.worktreesRoot().then((r) => {
      setValue(r.value)
      setEffective(r.effective)
    })
    void window.atelier.graft().then(setCarryOver)
  }, [])

  return (
    <SettingsSection title={t('settings.worktrees.title')}>
      <RowGroup>
        <SettingsRow
          label={t('settings.worktrees.folder')}
          description={
            <>
              {t('settings.worktrees.used')} <span className="font-mono">{effective || '…'}{t('settings.worktrees.pathPattern')}</span>
            </>
          }
        />
        <form
          className="flex items-center gap-2 px-3 pb-2"
          onSubmit={(e) => {
            e.preventDefault()
            void window.atelier.setWorktreesRoot(value).then((r) => {
              setEffective(r)
              setDirty(false)
            })
          }}
        >
          <Input
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setDirty(true)
            }}
            placeholder="~/.jarvis/worktrees"
            aria-label={t('settings.worktrees.folder')}
            className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
          />
          <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!dirty}>
            {t('settings.save')}
          </Button>
        </form>
        <SettingsRow
          label={t('settings.worktrees.carryOver')}
          description={t('settings.worktrees.carryOverHelp')}
        />
        <form
          className="flex items-center gap-2 px-3 pb-2"
          onSubmit={(e) => {
            e.preventDefault()
            void window.atelier.setGraft(carryOver).then(() => setCarryOverDirty(false))
          }}
        >
          <Input
            value={carryOver}
            onChange={(e) => {
              setCarryOver(e.target.value)
              setCarryOverDirty(true)
            }}
            placeholder="serviceAccount.json, .npmrc"
            aria-label={t('settings.worktrees.carryOverFiles')}
            className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
          />
          <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!carryOverDirty}>
            {t('settings.save')}
          </Button>
        </form>
      </RowGroup>
    </SettingsSection>
  )
}

/**
 * The editors found, and the one opened by default — ⌘K, a ticket's « Ouvrir »
 * button, the diff. The others stay one level down.
 */
/**
 * Jarvis itself: its version, and its update (« version locale », main/update.ts).
 * A newer `jarvis-v*` tag on the repo is built on this Mac, then swapped in.
 */
function JarvisSection(): React.JSX.Element {
  const u = useUpdateState()
  if (!u) return <SettingsSection title={t('settings.sections.jarvis')}><RowGroup><EmptyRow>{t('settings.reading')}</EmptyRow></RowGroup></SettingsSection>
  const available = u.latest !== null && (u.dev || newer(u.latest, u.current.version))
  const v = u.latest ? `v${u.latest}` : ''
  const status =
    u.phase === 'checking'
      ? t('settings.jarvis.checking')
      : u.phase === 'building'
        ? t('settings.jarvis.building', { version: v })
        : u.phase === 'ready'
          ? u.dev
            ? t('settings.jarvis.readyDev', { version: v })
            : t('settings.jarvis.ready', { version: v })
          : u.phase === 'failed'
            ? t('settings.jarvis.failed', { error: u.error.split('\n')[0] })
            : u.latest === null && u.checkedAt
              ? t('settings.jarvis.noRelease')
              : available
                ? t('settings.jarvis.available', { version: v })
                : u.checkedAt
                  ? t('settings.jarvis.upToDate', { when: new Date(u.checkedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) })
                  : u.dev
                    ? t('settings.jarvis.devHint')
                    : ''
  return (
    <SettingsSection title={t('settings.sections.jarvis')}>
      <RowGroup>
        <SettingsRow
          label={t('settings.jarvis.version')}
          description={
            <span className="font-mono">
              {u.dev
                ? t('settings.jarvis.fromRepo', { commit: u.current.commit })
                : t('settings.jarvis.builtFrom', { commit: u.current.commit, date: new Date(u.current.builtAt).toLocaleDateString('fr-FR') })}
            </span>
          }
        >
          <span className="px-2 font-mono text-note">{u.current.version}</span>
        </SettingsRow>
        <SettingsRow
          label={t('settings.jarvis.updates')}
          description={<span className={cn(u.phase === 'failed' && 'text-etat-danger-texte')}>{status}</span>}
        >
          {u.phase === 'building' ? (
            <StateIcon state="active" />
          ) : u.phase === 'ready' ? (
            <Button size="sm" className="h-7 text-ui" onClick={() => void window.atelier.installUpdate()}>
              {u.dev ? t('settings.jarvis.installApps') : t('settings.jarvis.restart')}
            </Button>
          ) : available ? (
            <Button size="sm" className="h-7 text-ui" onClick={() => void window.atelier.buildUpdate()}>
              {u.dev ? t('settings.jarvis.installBuild', { version: v }) : t('settings.jarvis.update', { version: v })}
            </Button>
          ) : (
            <Button variant="ghost" size="sm" className="h-7 text-ui" disabled={u.phase === 'checking'} onClick={() => void window.atelier.checkUpdate()}>
              {t('settings.jarvis.check')}
            </Button>
          )}
        </SettingsRow>
        {(u.phase === 'building' || u.phase === 'failed') && u.log.length > 0 && (
          <pre className="max-h-48 overflow-auto bg-muted/40 px-3 py-2 font-mono text-note leading-4 text-muted-foreground">
            {u.log.slice(-12).join('\n')}
          </pre>
        )}
      </RowGroup>
    </SettingsSection>
  )
}

/** Where Jarvis's update stands, kept current by the main process. */
export function useUpdateState(): UpdateState | null {
  const [u, setU] = useState<UpdateState | null>(null)
  useEffect(() => {
    if (typeof window.atelier.updateState !== 'function') return
    void window.atelier.updateState().then(setU)
    return window.atelier.onUpdateState(setU)
  }, [])
  return u
}

function EditorsSection(): React.JSX.Element {
  const { editors, defaultEditor } = useEditors()
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    void window.atelier.editors().then(() => setLoaded(true))
  }, [])
  return (
    <SettingsSection title={t('settings.sections.editors')}>
      <RowGroup>
        {editors.map((e) => (
          <SettingsRow
            key={e.id}
            label={e.name}
            description={
              <span className="font-mono">
                {e.path.replace(/^\/Users\/[^/]+/, '~')}
                {e.opensAtLine ? '' : ` · ${t('settings.editors.noLineOpening')}`}
              </span>
            }
          >
            {e.id === defaultEditor?.id ? (
              <span className="flex h-7 items-center gap-1.5 px-2 text-ui text-muted-foreground">
                <Check className="size-3.5" aria-hidden />
                {t('settings.editors.default')}
              </span>
            ) : (
              <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => void setDefaultEditor(e.id)}>
                {t('settings.editors.makeDefault')}
              </Button>
            )}
          </SettingsRow>
        ))}
        {loaded && editors.length === 0 && <EmptyRow>{t('settings.editors.none')}</EmptyRow>}
        {!loaded && <EmptyRow>{t('settings.reading')}</EmptyRow>}
      </RowGroup>
    </SettingsSection>
  )
}

/**
 * What a session receives BEFORE saying a word.
 *
 * This is the only place to read it. The role goes in as the system prompt, so
 * it shows nowhere — neither in the terminal nor in the transcript. The kickoff
 * goes in as a command argument, so it appears only once, buried. We spent a
 * day guessing what sessions really read; this page answers it in two seconds.
 */
function Prompts(): React.JSX.Element {
  const [type, setType] = useState<TicketType>('feature')
  const [prompts, setPrompts] = useState<
    { name: string; role: string; kickoff: string; tools: string; canWrite: boolean }[]
  >([])
  const [expanded, setExpanded] = useState<string | null>('Mise au propre')

  useEffect(() => {
    void window.atelier.promptsPreview(type).then(setPrompts)
  }, [type])

  return (
    <SettingsSection
      title={t('settings.prompts.title')}
      action={
        <Segments
          label={t('settings.prompts.ticketType')}
          value={type}
          options={TEMPLATES.map((x) => ({ id: x.id, name: x.name, icon: <TypeIcon type={x.id} className="size-3" /> }))}
          onChoose={setType}
        />
      }
    >
      {/* The role goes in as the system prompt: it can't be read anywhere else. */}
      <RowGroup>
        {prompts.map((r) => {
          const isExpanded = expanded === r.name
          return (
            <div key={r.name}>
              <button
                onClick={() => setExpanded(isExpanded ? null : r.name)}
                aria-expanded={isExpanded}
                className="flex h-10 w-full items-center gap-2.5 px-3 text-left hover:bg-accent/50"
              >
                <ChevronRight
                  className={cn('size-3.5 shrink-0 text-trait transition-transform', isExpanded && 'rotate-90')}
                />
                <span className="flex-1 text-ui font-medium">{r.name}</span>
                {/* Who can write to the repo: the most consequential piece of
                    information on this whole page. */}
                {r.canWrite && (
                  <span className="flex items-center gap-1 text-note text-muted-foreground">
                    <PenLine className="size-3" />
                    {t('settings.prompts.writesRepo')}
                  </span>
                )}
                <span className="w-24 text-right font-mono text-note text-muted-foreground">
                  {t('settings.prompts.chars', { length: r.role.length.toLocaleString('fr-FR') })}
                </span>
              </button>

              {isExpanded && (
                <div className="flex flex-col gap-3 border-t px-3 py-3">
                  {r.kickoff !== '' ? (
                    <PromptBlock title={t('settings.prompts.kickoff')}>{r.kickoff}</PromptBlock>
                  ) : (
                    <p className="text-note text-muted-foreground">{t('settings.prompts.noKickoff')}</p>
                  )}
                  <PromptBlock title={t('settings.prompts.role')}>{r.role}</PromptBlock>
                  <PromptBlock title={t('settings.prompts.tools')}>{r.tools}</PromptBlock>
                </div>
              )}
            </div>
          )
        })}
      </RowGroup>
    </SettingsSection>
  )
}

function PromptBlock({ title, children }: { title: string; children: string }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-note text-muted-foreground">{title}</span>
      <pre className="max-h-[22rem] overflow-auto whitespace-pre-wrap break-words rounded-md border bg-muted px-3 py-2 font-mono text-note">
        {children}
      </pre>
    </div>
  )
}
