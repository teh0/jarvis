import { useEffect, useState } from 'react'
import { Brain, Check, ChevronDown } from '@/components/design/icons'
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from 'cn'
import { PageContainer } from '@/components/design/page'
import { RowGroup, SettingsRow, EmptyRow, SettingsSection, Segments } from '@/components/design/settings'
import { newer, type UpdateState } from '../../shared/update'
import { StateIcon } from '@/components/design/state'
import { SESSION_KINDS, type Effort, type ModelChoice, type SessionAgent, type SessionAgents } from '../../shared/models'
import { Og, type OgName } from '@/components/bureau/og'
import { Checkbox } from '@/components/ui/checkbox'
import type { TelegramStatus } from '../../shared/telegram'
import { desktopSurface } from '@/components/bureau/windows'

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

const SECTIONS: { id: SectionId; title: string; group: string }[] = [
  { id: 'appearance', title: t('settings.sections.appearance'), group: t('settings.groups.atelier') },
  { id: 'jarvis', title: t('settings.sections.jarvis'), group: t('settings.groups.atelier') },
  { id: 'phone', title: t('settings.sections.phone'), group: t('settings.groups.atelier') },
  { id: 'claude', title: t('settings.sections.claude'), group: t('settings.groups.accounts') },
  { id: 'github', title: t('settings.sections.github'), group: t('settings.groups.accounts') },
  { id: 'figma', title: t('settings.sections.figma'), group: t('settings.groups.accounts') },
  { id: 'agents', title: t('settings.sections.agents'), group: t('settings.groups.agents') },
  { id: 'skills', title: t('settings.sections.skills'), group: t('settings.groups.agents') },
  { id: 'mcp', title: t('settings.sections.mcp'), group: t('settings.groups.agents') },
  { id: 'folders', title: t('settings.sections.folders'), group: t('settings.groups.machine') },
  { id: 'editors', title: t('settings.sections.editors'), group: t('settings.groups.machine') },
]

/** Data pages: the wide page container. */
const FULL_WIDTH_SECTIONS: SectionId[] = ['mcp']

/** Each section's icon in the Control Panel (Fugue, components/bureau/og.tsx). */
const SECTION_ICON: Record<SectionId, OgName> = {
  appearance: 'palette',
  jarvis: 'application-blue',
  phone: 'mobile-phone',
  claude: 'users',
  github: 'globe',
  figma: 'layers',
  agents: 'user',
  skills: 'hammer-screwdriver',
  mcp: 'plug',
  folders: 'folder',
  editors: 'pencil',
}

/** The section the next settings window opens on, until it reads it. */
let asked: SectionId | null = null

/**
 * The settings' window, on one of its sections (a balloon's « Clique sur cette bulle… »): opened, or brought to the
 * front if it is, and turned to that section either way.
 */
export function openSettings(section: SectionId): void {
  asked = section
  window.dispatchEvent(new CustomEvent('jarvis:settings-section', { detail: section }))
  desktopSurface.current?.openApp('settings')
}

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
  const groups = [...new Set(SECTIONS.map((s) => s.group))]

  return (
    <div className="flex min-h-0 flex-1">
      {/* The settings as XP's Control Panel (langage.md, « Le bureau »): a blue task pane, each group a box with its
          title, each section a link with its icon; the build it runs at the bottom. */}
      <nav className="bureau-volet-taches flex w-[210px] shrink-0 flex-col gap-3 overflow-y-auto p-2.5" aria-label={t('settings.nav')}>
        {groups.map((g) => (
          <div key={g} className="bureau-boite flex flex-col overflow-hidden">
            <span className="bureau-boite-tete flex h-6 items-center px-2.5 text-[12px]">{g}</span>
            <div className="flex flex-col py-1">
              {SECTIONS.filter((x) => x.group === g).map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-current={x.id === section}
                  onClick={() => setSection(x.id)}
                  className={cn(
                    'flex h-6 items-center gap-2 px-2.5 text-left text-[12px] outline-none hover:underline focus-visible:underline',
                    x.id === section ? 'font-bold text-[var(--bureau-encre-vous)]' : 'text-[var(--bureau-encre-volet)]',
                  )}
                >
                  <Og name={SECTION_ICON[x.id]} size={16} />
                  {x.title}
                </button>
              ))}
            </div>
          </div>
        ))}
        {/* Which Jarvis runs, and the commit it is built from (it left the footer, Theo 2026-10-18). */}
        {build && (
          <span className="mt-auto flex flex-col px-1 text-[11px] text-[var(--bureau-sur-couleur)]/85 tabular-nums" title={t('footer.versionTitle')}>
            <span className="truncate">Jarvis {build.version}</span>
            {build.commit && <span className="truncate text-[var(--bureau-sur-couleur)]/60">{build.commit.slice(0, 7)}</span>}
          </span>
        )}
      </nav>

      {/* The skills' organigram takes the whole room: a board to move around in, not a page. */}
      {section === 'skills' ? (
        <main className="flex min-h-0 flex-1 flex-col">
          <SkillsSection />
        </main>
      ) : (
      <main className="min-h-0 flex-1 overflow-y-auto">
        {/* The page container every page shares; a data page (the MCP inventory) gets the wide one. */}
        <PageContainer wide={FULL_WIDTH_SECTIONS.includes(section)}>
          {section === 'mcp' &&
            (survey ? <McpInventory inv={survey} /> : <p className="text-ui text-muted-foreground">{t('app.loadingMcp')}</p>)}
          {section === 'appearance' && <AppearanceSection />}
          {section === 'claude' && (
            <SettingsSection title={t('settings.sections.claude')}>
              <ClaudeAccounts />
            </SettingsSection>
          )}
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
          {section === 'folders' && (
            <>
              <FoldersSection reloadProjects={reloadProjects} />
              <WorktreesSection />
            </>
          )}
          {section === 'editors' && <EditorsSection />}
          {section === 'jarvis' && <JarvisSection />}
          {section === 'phone' && <PhoneSection />}
        </PageContainer>
      </main>
      )}
    </div>
  )
}

/**
 * The desktop's skin: Jarvis, the grey canvas, is the only one offered. Windows XP (2001) is an easter egg, turned on
 * by hand (`atelier:os`): it shows here only while it is on, so whoever chose it can come back; the change shows at once.
 */
function AppearanceSection(): React.JSX.Element {
  const { skin, persist } = useSkin()
  const skins: { id: Skin; thumb: React.ReactNode }[] = [
    { id: 'jarvis', thumb: <span className="bureau-vignette-os" data-os-vignette="jarvis" /> },
    ...(skin === 'xp' ? [{ id: 'xp' as const, thumb: <span className="bureau-vignette-os" data-os-vignette="xp" /> }] : []),
  ]
  return (
    <SettingsSection title={t('settings.sections.appearance')}>
      <div className="rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)] bg-[var(--bureau-fenetre)] p-3">
        <div className="mb-2 text-[13px] font-semibold text-[var(--bureau-encre)]">{t('settings.appearance.os')}</div>
        <RadioGroup value={skin} onValueChange={(v) => persist(v as Skin)} aria-label={t('settings.appearance.os')} className="grid max-w-[460px] grid-cols-2 gap-4">
          {skins.map(({ id, thumb }) => (
            <label key={id} className="grid cursor-pointer gap-1.5">
              <span
                className={cn(
                  'block overflow-hidden rounded-[var(--bureau-r-carte)] border border-[var(--bureau-filet-fort)] outline-offset-2',
                  skin === id && 'outline-2 outline-[var(--bureau-focus)]',
                )}
              >
                {thumb}
              </span>
              <span className="flex items-center gap-2 text-[12.5px] font-semibold">
                <RadioGroupItem value={id} />
                {t(`settings.appearance.skin.${id}`)}
              </span>
              <span className="pl-[22px] text-[11.5px] leading-snug text-[var(--bureau-encre-douce)]">{t(`settings.appearance.skin.${id}Help`)}</span>
            </label>
          ))}
        </RadioGroup>
        <p className="mt-3 border-t border-[var(--bureau-filet-pale)] pt-2.5 text-[12px] text-[var(--bureau-encre-douce)]">{t('settings.appearance.osHelp')}</p>
      </div>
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
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h2 className="flex h-12 shrink-0 items-center border-b px-5 text-page font-semibold">{t('settings.skills.mapTitle')}</h2>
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

  useEffect(() => {
    void window.atelier.worktreesRoot().then((r) => {
      setValue(r.value)
      setEffective(r.effective)
    })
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
  if (!s) return <SettingsSection title={t('settings.sections.phone')}><RowGroup><EmptyRow>{t('settings.reading')}</EmptyRow></RowGroup></SettingsSection>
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
      <SettingsSection title={t('settings.sections.phone')}>
        <p className="mb-3 text-[12px] text-[var(--bureau-encre-douce)]">{t('settings.phone.intro')}</p>
        <RowGroup>
          <SettingsRow label={t('settings.phone.token')} description={s.hasToken && !changing ? t('settings.phone.tokenStored', { bot: s.bot }) : t('settings.phone.tokenHelp')}>
            {s.hasToken && !changing && (
              <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => setChanging(true)}>
                {t('settings.phone.changeToken')}
              </Button>
            )}
          </SettingsRow>
          {(!s.hasToken || changing) && (
            <form
              className="flex flex-col gap-1.5 px-3 py-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (token.trim() && !busy) save()
              }}
            >
              <div className="flex items-center gap-2">
                <Input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={t('settings.phone.tokenPlaceholder')}
                  aria-label={t('settings.phone.token')}
                  autoComplete="off"
                  className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
                />
                <Button type="submit" size="sm" className="h-7 text-ui" disabled={!token.trim() || busy}>
                  {t('settings.phone.saveToken')}
                </Button>
              </div>
              {refusal && <span className="text-note text-etat-danger-texte">{refusal}</span>}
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
                <span className="flex items-center gap-1.5 text-ui">
                  <StateIcon state={s.error ? 'error' : 'done'} />
                  {t('settings.phone.pairedTo', { group: s.group })}
                </span>
                <Button variant="outline" size="sm" className="h-7 text-ui" onClick={() => void window.atelier.telegram.unlink().then(() => window.atelier.telegram.status().then(setS))}>
                  {t('settings.phone.unlink')}
                </Button>
              </>
            )}
          </SettingsRow>
          {!s.paired && s.hasToken && s.on && s.code && (
            <div className="flex items-center gap-2 px-3 pb-2.5">
              <Input readOnly value={command} aria-label={t('settings.phone.codeHelp')} onFocus={(e) => e.target.select()} className="h-7 min-w-0 flex-1 font-mono text-[13px] tracking-wider" />
              <Button variant="outline" size="sm" className="h-7 text-ui" onClick={() => window.atelier.copyToClipboard(command)}>
                {t('settings.phone.copy')}
              </Button>
            </div>
          )}
          {s.error && (
            <EmptyRow className="text-etat-danger-texte">
              <span className="flex items-center gap-1.5">
                <StateIcon state="error" />
                {t(`settings.phone.error.${s.error}`)}
              </span>
            </EmptyRow>
          )}
        </RowGroup>
      </SettingsSection>
      <SettingsSection title={t('settings.phone.steps')}>
        <RowGroup>
          <ol className="flex list-decimal flex-col gap-1.5 py-2.5 pr-3 pl-8 text-[12px] text-[var(--bureau-encre)]">
            {(['step1', 'step2', 'step3', 'step4'] as const).map((k) => (
              <li key={k}>{t(`settings.phone.${k}`)}</li>
            ))}
          </ol>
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

