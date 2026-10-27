import { useEffect, useRef, useState } from 'react'
import { Bot, Brain, Check, ChevronDown, Code, Folder, Idea, LogoFigma, LogoGithub, Palette, Plug, Plus, RotateCw, Search, Smartphone, UserAvatar, UserMultiple, type LucideIcon } from '@/components/design/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { GhState, Survey } from '../../shared/types'
import { setDefaultEditor, useEditors } from './lib/editors'
import type { SkillNode } from '../../shared/skillMap'
import { t } from '../../shared/i18n'
import GitHubAccount from './GitHubAccount'
import FigmaAccounts from './FigmaAccounts'
import ClaudeAccounts from './ClaudeAccounts'
import McpInventory from './McpInventory'
import SkillTree from './SkillTree'
import PathChip from './PathChip'
import { useSkin, type Skin } from '@/components/theme'
import { toastSkin } from '@/components/bureau/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from 'cn'
import { RowGroup, SettingsRow, EmptyRow, SettingsSection, SettingsPage, Segments } from '@/components/design/settings'
import { newer, type UpdateState } from '../../shared/update'
import { StateIcon } from '@/components/design/state'
import { SESSION_KINDS, type Effort, type ModelChoice, type SessionAgent, type SessionAgents } from '../../shared/models'
import { Checkbox } from '@/components/ui/checkbox'
import type { TelegramStatus } from '../../shared/telegram'
import { desktopSurface } from '@/components/bureau/windows'
import { Avatar } from '@/components/shell/userBar'
import { CountCap } from '@/components/bureau/pane'

export type SectionId =
  | 'mcp'
  | 'claude'
  | 'appearance'
  | 'github'
  | 'figma'
  | 'skills'
  | 'folders'
  | 'editors'
  | 'jarvis'
  | 'phone'
  | 'agents'

/** Each section, its word and its icon (16 px before the word in the column), under its group's small title. */
const SECTIONS: { id: SectionId; title: string; group: string; icon: LucideIcon }[] = [
  { id: 'appearance', title: t('settings.sections.appearance'), group: t('settings.groups.atelier'), icon: Palette },
  { id: 'jarvis', title: t('settings.sections.jarvis'), group: t('settings.groups.atelier'), icon: Bot },
  { id: 'phone', title: t('settings.sections.phone'), group: t('settings.groups.atelier'), icon: Smartphone },
  { id: 'claude', title: t('settings.sections.claude'), group: t('settings.groups.accounts'), icon: UserAvatar },
  { id: 'github', title: t('settings.sections.github'), group: t('settings.groups.accounts'), icon: LogoGithub },
  { id: 'figma', title: t('settings.sections.figma'), group: t('settings.groups.accounts'), icon: LogoFigma },
  { id: 'agents', title: t('settings.sections.agents'), group: t('settings.groups.agents'), icon: UserMultiple },
  { id: 'skills', title: t('settings.sections.skills'), group: t('settings.groups.agents'), icon: Idea },
  { id: 'mcp', title: t('settings.sections.mcp'), group: t('settings.groups.agents'), icon: Plug },
  { id: 'folders', title: t('settings.sections.folders'), group: t('settings.groups.machine'), icon: Folder },
  { id: 'editors', title: t('settings.sections.editors'), group: t('settings.groups.machine'), icon: Code },
]

/** The parts of an entry, shown under it while it is the one on screen: a click scrolls to that part. */
const SUBS: Partial<Record<SectionId, { id: string; title: string }[]>> = {
  folders: [
    { id: 'roots', title: t('settings.folders.title') },
    { id: 'worktrees', title: t('settings.worktrees.title') },
  ],
  phone: [
    { id: 'bot', title: t('settings.phone.bot') },
    { id: 'steps', title: t('settings.phone.steps') },
  ],
}

/** The sections that take the whole pane: a data table, a board to move around in. */
const FULL_WIDTH_SECTIONS: SectionId[] = ['mcp', 'skills']

/** The section the next settings window opens on, until it reads it. */
let asked: SectionId | null = null

/**
 * The settings' window, on one of its sections (a toast's « Clique ici… »): opened, or brought to the front if it is,
 * and turned to that section either way.
 */
export function openSettings(section: SectionId): void {
  asked = section
  window.dispatchEvent(new CustomEvent('jarvis:settings-section', { detail: section }))
  desktopSurface.current?.openApp('settings')
}

/**
 * The settings, as Discord's (GLOSSARY.md, « L'écran »): the inside of a large modal over the window. At the left a
 * column on the side surface — you (your face, your name, the Jarvis you run), a search over the entries, the entries
 * under small group titles with their icons, the parts of the selected one indented on a line —; at the right the
 * entry's title, then its sections with a hairline between two, one setting a row: its label, its value or control.
 */
export default function Settings({
  gh,
  reloadGh,
  reloadProjects,
  survey,
}: {
  gh: GhState | null
  reloadGh: () => void
  reloadProjects: () => void
  /** the MCP servers of every project, read from their .mcp.json */
  survey: Survey | null
}): React.JSX.Element {
  // The section asked for by whoever opened the window (`openSettings`), else the first.
  const [section, setSection] = useState<SectionId>(() => {
    const s = asked ?? 'appearance'
    asked = null
    return s
  })
  useEffect(() => {
    const go = (e: Event): void => {
      setSection((e as CustomEvent<SectionId>).detail)
      asked = null
    }
    window.addEventListener('jarvis:settings-section', go)
    return () => window.removeEventListener('jarvis:settings-section', go)
  }, [])
  const build = useUpdateState()?.current
  const [query, setQuery] = useState('')
  const [sub, setSub] = useState('')
  const content = useRef<HTMLDivElement>(null)
  const choose = (id: SectionId): void => {
    setSection(id)
    setSub(SUBS[id]?.[0]?.id ?? '')
    content.current?.scrollTo({ top: 0 })
  }
  const toSub = (id: string): void => {
    setSub(id)
    content.current?.querySelector(`#settings-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  // The search keeps the entries whose word, group or sub-entries hold what is typed, accents aside.
  const fold = (v: string): string => v.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const shown = SECTIONS.filter((x) => !query.trim() || [x.title, x.group, ...(SUBS[x.id] ?? []).map((y) => y.title)].some((w) => fold(w).includes(fold(query.trim()))))
  const groups = [...new Set(shown.map((s) => s.group))]
  const wide = FULL_WIDTH_SECTIONS.includes(section)
  const page = SECTIONS.find((x) => x.id === section)
  const name = gh?.account ?? t('shell.you')

  return (
    <div className="flex min-h-0 flex-1 text-[var(--bureau-ink)]">
      <nav aria-label={t('settings.nav')} className="flex w-[248px] shrink-0 flex-col overflow-y-auto border-r border-shell-hairline bg-shell-side px-3 pt-5 pb-4">
        {/* Who you are, as Discord's settings open on: your face, your name, the Jarvis you run. */}
        <div className="flex items-center gap-3 px-2 pb-4">
          <Avatar account={gh?.account ?? null} name={name} size={40} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-row leading-5 font-semibold text-[var(--strong-foreground)]">{name}</span>
            {build && <span className="truncate font-mono text-caption text-[var(--bureau-ink-faint)]">{[`Jarvis ${build.version}`, build.commit?.slice(0, 7)].filter(Boolean).join(' · ')}</span>}
          </span>
        </div>
        <label className="mb-1 flex h-8 shrink-0 items-center gap-2 rounded-control bg-shell-rail px-2.5 text-muted-foreground focus-within:text-[var(--reading-foreground)]">
          <Search className="size-4 shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && shown[0]) choose(shown[0].id)
            }}
            placeholder={t('settings.search')}
            aria-label={t('settings.search')}
            className="min-w-0 flex-1 bg-transparent text-body text-[var(--strong-foreground)] outline-none placeholder:text-muted-foreground"
          />
        </label>
        {shown.length === 0 && <p className="px-2 py-3 text-body text-[var(--bureau-ink-faint)]">{t('settings.searchNone')}</p>}
        {groups.map((g) => (
          <div key={g} className="flex flex-col gap-0.5 pt-4">
            <span className="px-2.5 pb-1 text-small font-semibold text-[var(--bureau-ink-faint)]">{g}</span>
            {shown
              .filter((x) => x.group === g)
              .map((x) => {
                const on = x.id === section
                const subs = SUBS[x.id] ?? []
                return (
                  <div key={x.id} className="flex flex-col">
                    <button
                      type="button"
                      onClick={() => choose(x.id)}
                      aria-current={on ? 'page' : undefined}
                      className={cn(
                        'flex h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-left text-salon transition-colors duration-120',
                        on ? 'bg-shell-selected font-medium text-[var(--strong-foreground)]' : 'text-muted-foreground hover:bg-shell-hover hover:text-[var(--reading-foreground)]',
                      )}
                    >
                      <x.icon className="size-[18px] shrink-0" aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{x.title}</span>
                    </button>
                    {/* The selected entry's own parts, indented on a line: a click goes to that part. */}
                    {on && subs.length > 0 && (
                      <div className="my-1 ml-[19px] flex flex-col border-l-2 border-shell-hairline">
                        {subs.map((y) => (
                          <button
                            key={y.id}
                            type="button"
                            onClick={() => toSub(y.id)}
                            className={cn(
                              '-ml-0.5 flex h-8 items-center border-l-2 pl-3 text-left text-body transition-colors duration-120',
                              sub === y.id ? 'border-[var(--strong-foreground)] text-[var(--strong-foreground)]' : 'border-transparent text-muted-foreground hover:text-[var(--reading-foreground)]',
                            )}
                          >
                            <span className="truncate">{y.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
          </div>
        ))}
      </nav>
      <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-shell-main">
        <header className="shrink-0 px-10 pt-8 pb-5 pr-20">
          <h1 className="text-[24px] leading-8 font-semibold tracking-[-0.01em] text-[var(--strong-foreground)]">{page?.title}</h1>
        </header>
        <SettingsPage.Provider value={page?.title ?? ''}>
          <div ref={content} className={cn('flex min-h-0 flex-1 flex-col', wide ? '' : 'overflow-y-auto')}>
            {section === 'skills' ? (
              <SkillsSection />
            ) : (
              <div className={cn('flex flex-col', wide ? 'min-h-0 flex-1' : 'max-w-[820px] px-10 pb-12')}>
                {section === 'mcp' &&
                  (survey ? <McpInventory inv={survey} /> : <EmptyRow>{t('app.loadingMcp')}</EmptyRow>)}
                {section === 'appearance' && <AppearanceSection />}
                {section === 'claude' && (
                  <SettingsSection icon={UserAvatar} title={t('settings.sections.claude')} lead={t('footer.accounts.note')}>
                    <ClaudeAccounts />
                  </SettingsSection>
                )}
                {section === 'github' && (
                  <SettingsSection icon={LogoGithub} title={t('settings.sections.github')} lead={t('settings.github.lead')}>
                    <GitHubAccount gh={gh} reload={reloadGh} />
                  </SettingsSection>
                )}
                {section === 'figma' && (
                  <SettingsSection icon={LogoFigma} title={t('settings.sections.figma')} lead={t('settings.figma.lead')}>
                    <FigmaAccounts />
                  </SettingsSection>
                )}
                {section === 'agents' && <AgentsSection />}
                {section === 'folders' && (
                  <>
                    <FoldersSection reloadProjects={reloadProjects} />
                    <WorktreesSection />
                  </>
                )}
                {section === 'editors' && <EditorsSection />}
                {section === 'jarvis' && <JarvisSection />}
                {section === 'phone' && <PhoneSection />}
              </div>
            )}
          </div>
        </SettingsPage.Provider>
      </main>
    </div>
  )
}

/**
 * The desktop's skin, one quiet row: Jarvis, the grey canvas, is the only one offered. Windows XP (2001) is an easter
 * egg, turned on from the palette (⌘K, « xp »; `atelier:os`): it shows here only while it is on, with a « Revenir »
 * so whoever chose it can come back; the change shows at once.
 */
function AppearanceSection(): React.JSX.Element {
  const { skin, persist } = useSkin()
  const back = (): void => {
    persist('jarvis')
    toastSkin('jarvis')
  }
  const skins: { id: Skin; name: string }[] = [
    { id: 'jarvis', name: t('settings.appearance.skin.jarvis') },
    ...(skin === 'xp' ? [{ id: 'xp' as const, name: t('settings.appearance.skin.xp') }] : []),
  ]
  return (
    <SettingsSection icon={Palette} title={t('settings.sections.appearance')} lead={t('settings.appearance.osHelp')}>
      <RowGroup>
        <SettingsRow label={t('settings.appearance.os')} description={t(`settings.appearance.skin.${skin}Help`)}>
          <div className="flex items-center gap-2">
            {skin === 'xp' && (
              <Button variant="ghost" size="sm" onClick={() => back()}>
                {t('bureau.skin.back')}
              </Button>
            )}
            <Segments label={t('settings.appearance.os')} value={skin} options={skins} onChoose={persist} />
          </div>
        </SettingsRow>
      </RowGroup>
    </SettingsSection>
  )
}

/**
 * Who works with which model: the sessions Jarvis launches (a discussion, the setup). The models are the
 * account's own list; the effort, what each model accepts.
 */
function AgentsSection(): React.JSX.Element {
  const [sessions, setSessions] = useState<SessionAgents | null>(null)
  const [models, setModels] = useState<ModelChoice[] | null>(null)
  useEffect(() => {
    void window.atelier.sessionAgents().then(setSessions)
    void window.atelier.models().then(setModels)
  }, [])
  return (
    <SettingsSection icon={UserMultiple} title={t('settings.agents.sessions')} lead={t('settings.agents.sessionsHelp')}>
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
  )
}

/** A model, from the account's list, and its effort when the model has one. */
function AgentChoice({
  agent,
  models,
  onChange,
}: {
  agent: SessionAgent
  models: ModelChoice[] | null
  onChange: (a: SessionAgent) => void
}): React.JSX.Element {
  const model = models?.find((m) => m.value === agent.model)
  const efforts = model?.efforts ?? []
  return (
    <div className="flex items-center gap-2">
      {efforts.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="text-muted-foreground" title={t('settings.agents.effort')}>
              <Brain />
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
          <Button variant="outline" size="sm" className="w-[160px] justify-between gap-2">
            <span className="truncate">{model?.name ?? agent.model}</span>
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-[360px] w-72 overflow-y-auto">
          {models === null && <div className="px-2 py-1.5 text-small text-muted-foreground">{t('settings.agents.loading')}</div>}
          {models?.map((m) => (
            <DropdownMenuItem
              key={m.value}
              onSelect={() => onChange({ model: m.value, effort: m.efforts.includes(agent.effort as Effort) ? agent.effort : '' })}
              className="flex items-start gap-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-body">{m.name}</span>
                <span className="block text-small text-muted-foreground">{m.description}</span>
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
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h2 className="flex h-11 shrink-0 items-center gap-2.5 border-b border-[var(--bureau-filet)] px-5 text-heading font-semibold text-[var(--strong-foreground)]">
        <Idea className="size-5 text-[var(--bureau-ink-muted)]" aria-hidden />
        {t('settings.skills.mapTitle')}
      </h2>
      {map === undefined ? (
        <EmptyRow>{t('settings.reading')}</EmptyRow>
      ) : map === null ? (
        <EmptyRow>{t('settings.skills.mapNone')}</EmptyRow>
      ) : (
        <SkillTree root={map} />
      )}
    </div>
  )
}

function SkillsSection(): React.JSX.Element {
  return <SkillMapSection />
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
    <SettingsSection id="roots" icon={Folder} title={t('settings.folders.title')} lead={t('settings.folders.lead')}>
      <RowGroup>
        {(roots ?? []).map((r) => (
          <SettingsRow key={r} icon={Folder} label={<PathChip path={r} />}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => persist((roots ?? []).filter((x) => x !== r))}
            >
              {t('settings.folders.remove')}
            </Button>
          </SettingsRow>
        ))}
        {roots && roots.length === 0 && <EmptyRow>{t('settings.folders.none')}</EmptyRow>}
        {!roots && <EmptyRow>{t('settings.reading')}</EmptyRow>}
        <form
          className="mt-3 flex items-center gap-3 px-3"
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
            className="h-9 min-w-0 flex-1 font-mono text-small"
          />
          <Button type="submit" size="sm" disabled={!adding.trim()}>
            <Plus />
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

  useEffect(() => {
    void window.atelier.worktreesRoot().then((r) => {
      setValue(r.value)
      setEffective(r.effective)
    })
  }, [])

  return (
    <SettingsSection id="worktrees" title={t('settings.worktrees.title')}>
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
          className="mt-3 flex items-center gap-3 px-3"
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
            className="h-9 min-w-0 flex-1 font-mono text-small"
          />
          <Button type="submit" size="sm" variant="outline" disabled={!dirty}>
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
  const [language, setLanguage] = useState('French')
  useEffect(() => {
    void window.atelier.language().then(setLanguage)
  }, [])
  if (!u) return <SettingsSection icon={Bot} title={t('settings.sections.jarvis')}><RowGroup><EmptyRow>{t('settings.reading')}</EmptyRow></RowGroup></SettingsSection>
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
    <SettingsSection icon={Bot} title={t('settings.sections.jarvis')} lead={t('settings.jarvis.lead')}>
      <RowGroup>
        <SettingsRow label={t('settings.jarvis.language')} description={t('settings.jarvis.languageHelp')}>
          <Segments
            label={t('settings.jarvis.language')}
            value={language}
            options={[
              { id: 'French', name: 'Français' },
              { id: 'English', name: 'English' },
            ]}
            onChoose={(v) => {
              setLanguage(v)
              void window.atelier.setLanguage(v)
            }}
          />
        </SettingsRow>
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
          <span className="px-2 font-mono text-body text-[var(--bureau-ink-muted)] tabular-nums">{u.current.version}</span>
        </SettingsRow>
        <SettingsRow
          label={t('settings.jarvis.updates')}
          description={<span className={cn(u.phase === 'failed' && 'text-state-danger-text')}>{status}</span>}
        >
          {u.phase === 'building' ? (
            <StateIcon state="active" />
          ) : u.phase === 'ready' ? (
            <Button size="sm" onClick={() => void window.atelier.installUpdate()}>
              {u.dev ? t('settings.jarvis.installApps') : t('settings.jarvis.restart')}
            </Button>
          ) : available ? (
            <Button size="sm" onClick={() => void window.atelier.buildUpdate()}>
              {u.dev ? t('settings.jarvis.installBuild', { version: v }) : t('settings.jarvis.update', { version: v })}
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled={u.phase === 'checking'} onClick={() => void window.atelier.checkUpdate()}>
              <RotateCw />
              {t('settings.jarvis.check')}
            </Button>
          )}
        </SettingsRow>
        {(u.phase === 'building' || u.phase === 'failed') && u.log.length > 0 && (
          <pre className="mx-3 max-h-48 overflow-auto rounded-[var(--bureau-r-controle)] bg-[var(--bureau-creux)] px-3 py-2 font-mono text-small leading-4 text-[var(--bureau-ink-muted)]">
            {u.log.slice(-12).join('\n')}
          </pre>
        )}
      </RowGroup>
    </SettingsSection>
  )
}

/**
 * Jarvis on the phone (main/telegram.ts): a Telegram bot in a private group with Topics, one topic per mission. The
 * bot's token goes in once, encrypted, never shown back; the group binds itself with the one-time code shown here.
 */
function PhoneSection(): React.JSX.Element {
  const [s, setS] = useState<TelegramStatus | null>(null)
  const [token, setToken] = useState('')
  const [changing, setChanging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState('')
  useEffect(() => {
    void window.atelier.telegram.status().then(setS)
    return window.atelier.telegram.onStatus(setS)
  }, [])
  if (!s) return <SettingsSection icon={Smartphone} title={t('settings.sections.phone')}><RowGroup><EmptyRow>{t('settings.reading')}</EmptyRow></RowGroup></SettingsSection>
  const save = (): void => {
    setBusy(true)
    setRefusal('')
    void window.atelier.telegram
      .setToken(token)
      .then((r) => {
        if (r.ok) {
          setToken('')
          setChanging(false)
          void window.atelier.telegram.status().then(setS)
        } else setRefusal(t(`settings.phone.tokenError.${r.reason || 'refused'}` as 'settings.phone.tokenError.refused'))
      })
      .finally(() => setBusy(false))
  }
  const command = `/start ${s.code}`
  return (
    <>
      <SettingsSection id="bot" icon={Smartphone} title={t('settings.sections.phone')} lead={t('settings.phone.intro')}>
        <RowGroup>
          <SettingsRow label={t('settings.phone.token')} description={s.hasToken && !changing ? t('settings.phone.tokenStored', { bot: s.bot }) : t('settings.phone.tokenHelp')}>
            {s.hasToken && !changing && (
              <Button variant="ghost" size="sm" onClick={() => setChanging(true)}>
                {t('settings.phone.changeToken')}
              </Button>
            )}
          </SettingsRow>
          {(!s.hasToken || changing) && (
            <form
              className="mt-3 flex flex-col gap-2 px-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (token.trim() && !busy) save()
              }}
            >
              <div className="flex items-center gap-3">
                <Input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={t('settings.phone.tokenPlaceholder')}
                  aria-label={t('settings.phone.token')}
                  autoComplete="off"
                  className="h-9 min-w-0 flex-1 font-mono text-small"
                />
                <Button type="submit" size="sm" disabled={!token.trim() || busy}>
                  {t('settings.phone.saveToken')}
                </Button>
              </div>
              {refusal && <span className="text-small text-state-danger-text">{refusal}</span>}
            </form>
          )}
          <SettingsRow label={t('settings.phone.on')} description={t('settings.phone.onHelp')}>
            <Checkbox
              checked={s.on}
              disabled={!s.hasToken}
              aria-label={t('settings.phone.on')}
              onCheckedChange={(v) => void window.atelier.telegram.setOn(v === true).then(() => window.atelier.telegram.status().then(setS))}
            />
          </SettingsRow>
          <SettingsRow
            label={t('settings.phone.group')}
            description={s.paired ? t('settings.phone.pairedHelp') : s.hasToken && s.on ? t('settings.phone.codeHelp') : t('settings.phone.waiting')}
          >
            {s.paired && (
              <>
                <span className="flex items-center gap-1.5 text-body">
                  <StateIcon state={s.error ? 'error' : 'done'} />
                  {t('settings.phone.pairedTo', { group: s.group })}
                </span>
                <Button variant="outline" size="sm" onClick={() => void window.atelier.telegram.unlink().then(() => window.atelier.telegram.status().then(setS))}>
                  {t('settings.phone.unlink')}
                </Button>
              </>
            )}
          </SettingsRow>
          {!s.paired && s.hasToken && s.on && s.code && (
            <div className="mt-3 flex items-center gap-3 px-3">
              <Input readOnly value={command} aria-label={t('settings.phone.codeHelp')} onFocus={(e) => e.target.select()} className="h-9 min-w-0 flex-1 font-mono text-small tracking-wider" />
              <Button variant="outline" size="sm" onClick={() => window.atelier.copyToClipboard(command)}>
                {t('settings.phone.copy')}
              </Button>
            </div>
          )}
          {s.error && (
            <EmptyRow className="text-state-danger-text">
              <span className="flex items-center gap-1.5">
                <StateIcon state="error" />
                {t(`settings.phone.error.${s.error}`)}
              </span>
            </EmptyRow>
          )}
        </RowGroup>
      </SettingsSection>
      <SettingsSection id="steps" title={t('settings.phone.steps')}>
        <RowGroup>
          {(['step1', 'step2', 'step3', 'step4'] as const).map((k, i) => (
            <div key={k} className="flex min-h-9 items-center gap-3 px-3 py-1.5">
              <CountCap count={i + 1} className="text-[var(--strong-foreground)]" />
              <span className="text-body text-[var(--reading-foreground)]">{t(`settings.phone.${k}`)}</span>
            </div>
          ))}
        </RowGroup>
      </SettingsSection>
    </>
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
    <SettingsSection icon={Code} title={t('settings.sections.editors')} lead={t('settings.editors.lead')}>
      <RowGroup>
        {editors.map((e) => (
          <SettingsRow
            key={e.id}
            icon={Code}
            label={e.name}
            description={
              <span className="font-mono">
                {e.path.replace(/^\/Users\/[^/]+/, '~')}
                {e.opensAtLine ? '' : ` · ${t('settings.editors.noLineOpening')}`}
              </span>
            }
          >
            {e.id === defaultEditor?.id ? (
              <span className="flex h-8 items-center gap-1.5 px-2 text-body text-[var(--bureau-ink-muted)]">
                <Check className="size-4" aria-hidden />
                {t('settings.editors.default')}
              </span>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => void setDefaultEditor(e.id)}>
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

