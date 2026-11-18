import { useEffect, useRef, useState } from 'react'
import { Bot, Code, Folder, Idea, Locked, LogoFigma, LogoGithub, Palette, Plug, Search, Smartphone, UserAvatar, UserMultiple, type LucideIcon } from '@/components/ui/icons'
import type { GhState, Survey } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import GitHubAccount from './githubAccount'
import FigmaAccounts from './figmaAccounts'
import ClaudeAccounts from './claudeAccounts'
import McpInventory from './mcpInventory'
import { Pressable } from '@/components/ui/pressable'
import { Row } from '@/components/ui/row'
import { cn } from 'cn'
import { SettingsSection, SettingsPage } from '@/components/settings/section'
import { navigation } from '@/lib/navigation'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { EmptyState } from '@/components/ui/empty-state'
import { AppearanceSection } from '@/components/settings/appearance'
import { AgentsSection } from '@/components/settings/agents'
import { SkillsSection } from '@/components/settings/skills'
import { FoldersSection, WorktreesSection } from '@/components/settings/folders'
import { JarvisSection, useUpdateState } from '@/components/settings/jarvis'
import { PhoneSection } from '@/components/settings/phone'
import { EditorsSection } from '@/components/settings/editors'
import { VaultSection } from '@/components/settings/vault'
import { useGlide } from '@/components/ui/tabs'
import '@/components/ui/scene.css'
import './settings.css'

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
  | 'vault'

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
  { id: 'vault', title: t('settings.sections.vault'), group: t('settings.groups.agents'), icon: Locked },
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
 * The settings' window, on one of its sections (a toast's 'Click here…'): opened, or brought to the front if it is,
 * and turned to that section either way.
 */
export function openSettings(section: SectionId): void {
  asked = section
  window.dispatchEvent(new CustomEvent('jarvis:settings-section', { detail: section }))
  navigation.current?.openApp('settings')
}

/**
 * The settings, as Discord's (GLOSSARY.md, 'The screen'): the inside of a large modal over the window. At the left a
 * column on the side surface — you (your face, your name, the Jarvis you run), a search over the entries, the entries
 * under small group titles with their icons, the parts of the selected one indented on a line —; at the right the
 * entry's title, then its sections with a hairline between two, one setting a row: its label, its value or control.
 * A work page (Theo, 2026-11-18): no ground, no entrance; the selection's plate slides from one entry to the next, the
 * section you switch to arrives (`scene-arrive-page`), what opens inline unfolds (settings.css).
 */
export default function SettingsWindow({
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
      setMoved(true)
      asked = null
    }
    window.addEventListener('jarvis:settings-section', go)
    return () => window.removeEventListener('jarvis:settings-section', go)
  }, [])
  const build = useUpdateState()?.current
  const [query, setQuery] = useState('')
  const [sub, setSub] = useState('')
  // Switched at least once: from then on a section arrives; the one the window opens on is just there.
  const [moved, setMoved] = useState(false)
  const content = useRef<HTMLDivElement>(null)
  const choose = (id: SectionId): void => {
    setMoved(id !== section || moved)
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
  // The selection's one plate, under the chosen entry, sliding to the next (and placed again when the search filters).
  const plate = useGlide<HTMLElement>(true, `${section}:${query}`, { chosen: '[data-chosen]', items: '[data-slot=row]', column: true })
  const arrive = moved ? 'scene-arrive-page' : undefined

  return (
    <div className="settings-page flex min-h-0 flex-1 text-default">
      <nav ref={plate.bar} aria-label={t('settings.nav')} className="relative isolate flex w-column shrink-0 flex-col overflow-y-auto border-r border-region bg-column px-3 pt-5 pb-4">
        <span ref={plate.plate} data-axis="column" aria-hidden className="tabs-plate" />
        {/* Who you are, as Discord's settings open on: your face, your name, the Jarvis you run. */}
        <div className="flex items-center gap-3 px-2 pb-4">
          <Avatar name={name} src={githubPicture(gh?.account ?? null)} size={40} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium text-default">{name}</span>
            {build && <span className="truncate font-mono text-xs text-faint">{[`Jarvis ${build.version}`, build.commit?.slice(0, 7)].filter(Boolean).join(' · ')}</span>}
          </span>
        </div>
        <label className="mb-1 flex h-8 shrink-0 items-center gap-2 rounded-control bg-base-lowest px-2.5 text-muted focus-within:text-default">
          <Search className="size-4 shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && shown[0]) choose(shown[0].id)
            }}
            placeholder={t('settings.search')}
            aria-label={t('settings.search')}
            className="min-w-0 flex-1 bg-transparent text-sm text-default outline-none placeholder:text-muted"
          />
        </label>
        {shown.length === 0 && <p className="px-2 py-3 text-sm text-faint">{t('settings.searchNone')}</p>}
        {groups.map((g) => (
          <div key={g} className="flex flex-col gap-0.5 pt-4">
            <span className="px-2.5 pb-1 text-xs font-medium text-faint">{g}</span>
            {shown
              .filter((x) => x.group === g)
              .map((x) => {
                const on = x.id === section
                const subs = SUBS[x.id] ?? []
                return (
                  <div key={x.id} className="flex flex-col">
                    <Row
                      size="lg"
                      data-chosen={on || undefined}
                      aria-current={on ? 'page' : undefined}
                      mark={<x.icon aria-hidden />}
                      onClick={() => choose(x.id)}
                      className={cn('px-2.5 text-md', on && 'font-medium text-strong hover:bg-transparent hover:text-strong')}
                    >
                      {x.title}
                    </Row>
                    {/* The selected entry's own parts, indented on a line: a click goes to that part. */}
                    {on && subs.length > 0 && (
                      <div className={cn('my-1 ml-4.75 flex flex-col border-l-2 border-muted', moved && 'settings-open')}>
                        {subs.map((y) => (
                          <Pressable
                            key={y.id}
                            onClick={() => toSub(y.id)}
                            className={cn(
                              '-ml-0.5 flex h-row-sm items-center border-l-2 pl-3 text-left text-sm transition-colors duration-200',
                              sub === y.id ? 'border-text-default text-default' : 'border-transparent text-muted hover:text-default',
                            )}
                          >
                            <span className="truncate">{y.title}</span>
                          </Pressable>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
          </div>
        ))}
      </nav>
      <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-pane">
        <header key={section} className={cn('shrink-0 px-10 pt-8 pb-5 pr-20', arrive)}>
          <h1 className="heading-xl text-strong">{page?.title}</h1>
        </header>
        <SettingsPage.Provider value={page?.title ?? ''}>
          <div key={section} ref={content} className={cn('flex min-h-0 flex-1 flex-col', wide ? '' : 'overflow-y-auto', arrive)}>
            {section === 'skills' ? (
              <SkillsSection />
            ) : (
              <div className={cn('flex flex-col', wide ? 'min-h-0 flex-1' : 'max-w-reading px-10 pb-12')}>
                {section === 'mcp' &&
                  (survey ? <McpInventory inv={survey} /> : <EmptyState inline>{t('app.loadingMcp')}</EmptyState>)}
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
                {section === 'vault' && <VaultSection />}
              </div>
            )}
          </div>
        </SettingsPage.Provider>
      </main>
    </div>
  )
}

