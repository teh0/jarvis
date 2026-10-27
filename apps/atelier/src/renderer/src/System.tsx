import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { STATES, StateLabel, type StateName } from '@/components/design/state'
import { SettingsRow, SettingsSection, RowGroup, Segments, EmptyRow } from '@/components/design/settings'
import { TitleBar, TitleMark, TitleSlot, WindowButton } from '@/components/bureau/window'
import { WindowBand, WindowColumn } from '@/components/bureau/column'
import { DesktopToast } from '@/components/bureau/toast'
import { DESKTOP_ICON, DESKTOP_LABEL, ProjectSquare } from '@/components/bureau/projectSquare'
import { AppIcon, type AppIconId } from '@/components/bureau/appIcon'
import { AiGaugeView } from '@/components/bureau/aiGauge'
import { ErrorDialog } from '@/components/bureau/errorDialog'
import { TrashIcon } from './Trash'
import { TaskbarPlayerView } from './TaskbarPlayer'
import { ConversationPreview, ConversationHeader, NowLine, Dot, AgentWorkOf } from './ChatThread'
import { CREW_LIST, CrewAvatar, crewName, crewOf, type Member, type Moment } from '@/components/design/crew'
import { CrewPresence, ThreadCard, ThreadPane } from '@/components/design/thread'
import type { ChatState } from '../../shared/chat'
import { sampleConversation, sampleThread } from '@/components/design/conversationSample'
import { ContextRing, ModelButton } from './ComposerTools'
import { sampleMission } from '@/components/design/missionSample'
import { sampleProject } from '@/components/design/projectSample'
import { sampleSetup } from '@/components/design/setupSample'
import { FactRows, InstallerButtons, InstallerFrame, PageTitle, ToolRows } from '@/components/bureau/installer'
import { ProjectFrame, MissionsPane } from './ProjectWindow'
import { MissionHeader } from '@/components/bureau/missionHeader'
import type { ProjectEntry } from '@/components/bureau/windows'
import { MissionTabs, TicketBoard } from './MissionExplorer'
import { AgentsLive, FileRows, PaneTitle, TicketHead } from './MissionDashboard'
import { ReleaseList } from './MissionReleases'
import PlanView from './PlanView'
import { Prose } from '@/components/design/prose'
import { Facts, Ident, Shortcut } from '@/components/design/misc'
import * as Icons from '@/components/design/icons'
import { Grid, Notification, Plus, Screen, Search } from '@/components/design/icons'
import { MENU_PANEL, MENU_ROW, MENU_SEPARATOR, MenuHead, MenuLabel } from '@/components/bureau/menu'
import { WindowCard } from '@/components/bureau/windowCard'
import { EmptyState, PaneHead } from '@/components/bureau/pane'
import { Book, Bot, Code, Folder, FolderOpen, GitBranch, KeyRound, LogoFigma, Plug, Recycle, Trash2, type LucideIcon } from '@/components/design/icons'

/** The page's sections, in the order the column lists them: each one a piece of the language, shown on sample data. */
type Section = 'bureau' | 'window' | 'conversation' | 'crew' | 'question' | 'mission' | 'project' | 'installer' | 'settings' | 'lists' | 'buttons' | 'states' | 'icons' | 'typography'
const SECTIONS: Section[] = ['bureau', 'window', 'conversation', 'crew', 'question', 'mission', 'project', 'installer', 'settings', 'lists', 'buttons', 'states', 'icons', 'typography']
/** Each section's icon in the column, the Carbon one the piece itself wears where it has one. */
const SECTION_ICON: Record<Section, LucideIcon> = {
  bureau: Icons.Screen,
  window: Icons.Layers,
  conversation: Icons.Bot,
  crew: Icons.Bot,
  question: Icons.Idea,
  mission: Icons.Rocket,
  project: Icons.Folder,
  installer: Icons.Box,
  settings: Icons.Settings,
  lists: Icons.ListChecked,
  buttons: Icons.Return,
  states: Icons.Activity,
  icons: Icons.Grid,
  typography: Icons.FileText,
}

/**
 * Jarvis's design system, in Jarvis itself (langage.md, « Jarvis OS », direction of 2026-10-25): every piece of the
 * language shown live with the app's own components, never a drawing of them — the window every screen shares (a
 * header band, a column, a page) holds the page itself: a section per entry of its column, each played on a sample.
 * The rules are written in docs/design/langage.md; this page shows them. A new piece of the language comes here first.
 */
export default function System(): React.JSX.Element {
  const [section, setSection] = useState<Section>('bureau')
  return (
    <div className="flex min-h-0 flex-1 flex-col text-[var(--bureau-ink)]">
      <WindowBand title={t('system.title')}>
        <span className="truncate text-small text-[var(--bureau-ink-muted)]">{t('system.lead')}</span>
      </WindowBand>
      <div className="flex min-h-0 flex-1">
        <WindowColumn label={t('system.title')} entry={section} onEntry={setSection} groups={[{ entries: SECTIONS.map((id) => ({ id, name: t(`system.${id}`), icon: SECTION_ICON[id] })) }]} />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-6 py-5">
          <Page section={section} />
        </div>
      </div>
    </div>
  )
}

/** A section's page: its title in the strong ink, its lead in grey on 70 ch, then the pieces. */
function Page({ section }: { section: Section }): React.JSX.Element {
  const lead = section === 'bureau' ? '' : t(`system.${section}Lead` as 'system.windowLead')
  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h2 className="text-title font-semibold text-[var(--strong-foreground)]">{t(`system.${section}`)}</h2>
        {lead && <p className="max-w-[70ch] text-body text-[var(--bureau-ink-muted)]">{lead}</p>}
      </header>
      {section === 'bureau' && <BureauSection />}
      {section === 'window' && <WindowSection />}
      {section === 'conversation' && <ConversationSection />}
      {section === 'crew' && <CrewSection />}
      {section === 'question' && <QuestionSection />}
      {section === 'mission' && <MissionSection />}
      {section === 'project' && <ProjectSection />}
      {section === 'installer' && <InstallerSection />}
      {section === 'settings' && <SettingsSample />}
      {section === 'lists' && <ListsSection />}
      {section === 'buttons' && <ButtonsSection />}
      {section === 'states' && <StatesSection />}
      {section === 'icons' && <IconsSection />}
      {section === 'typography' && <TypographySection />}
    </section>
  )
}

/** A sample window: the chrome round a piece, at the size the piece asks for. */
function Sample({ title, width, height, children, className }: { title: string; width: number; height?: number; children: React.ReactNode; className?: string }): React.JSX.Element {
  return (
    <div className={cn('bureau-fenetre flex max-w-full shrink-0 flex-col overflow-hidden', className)} style={{ width, height }}>
      <TitleBar title={title}>
        <WindowButton role="close" label={t('bureau.close')} />
        <WindowButton role="minimise" label={t('bureau.minimise')} />
        <WindowButton role="maximise" label={t('bureau.maximise')} />
      </TitleBar>
      <div className="flex min-h-0 flex-1 flex-col bg-[var(--bureau-fenetre)]">{children}</div>
    </div>
  )
}

/** A small grey word over a group of pieces. */
function Label({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <span className="font-mono text-small text-[var(--bureau-ink-faint)]">{children}</span>
}

/**
 * The desktop: two windows' chrome, one with the focus; the « Jarvis » menu as it opens, still; a bar with a tab in
 * each of its three states, the desks, the player, the gauge; the gauge in its four states; a toast that waits on you;
 * a project's square counting what waits, « Ajouter un projet », and the trash.
 */
function BureauSection(): React.JSX.Element {
  const row = (icon: React.ReactNode, label: string, keys?: string, lit = false): React.JSX.Element => (
    <div className={cn(MENU_ROW, lit && 'bg-[var(--bureau-highlight)]')} data-highlighted={lit ? '' : undefined}>
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {keys && <Shortcut keys={keys} className="ml-auto pl-4" />}
    </div>
  )
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-4">
        {(['focused', 'hover', 'blurred'] as const).map((k) => (
          <div key={k} className="bureau-fenetre flex w-[240px] flex-col overflow-hidden" data-inactive={k === 'blurred' ? '' : undefined}>
            <TitleBar title={t(`system.bureauWindow.${k}`)}>
              {/* `data-hover` on the group: the glyphs, as under the pointer. */}
              <span className="bureau-feux contents" data-hover={k === 'hover' ? '' : undefined}>
                <WindowButton role="close" label={t('bureau.close')} />
                <WindowButton role="minimise" label={t('bureau.minimise')} />
                <WindowButton role="maximise" label={t('bureau.maximise')} />
              </span>
            </TitleBar>
            <div className="h-16 bg-[var(--bureau-fenetre)]" />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-start gap-6">
        {/* The « Jarvis » menu, still: its head, three groups, a project's row under the pointer with its « + ». */}
        <div className={cn(MENU_PANEL, 'w-[320px]')}>
          <MenuHead version="v0.1.0" />
          <div className={MENU_SEPARATOR} />
          <MenuLabel>{t('bureau.projects')}</MenuLabel>
          <div className={cn(MENU_ROW, 'bg-[var(--bureau-highlight)] pr-1.5')} data-highlighted="">
            <ProjectSquare project="" name="Basta" size={20} />
            <span className="min-w-0 flex-1 truncate">Basta</span>
            <span className="shrink-0 font-mono text-small font-normal text-[var(--bureau-attention-texte)]">{t('bureau.waitingCount', { count: 2 })}</span>
            <span className="grid size-6 shrink-0 place-items-center rounded-[var(--bureau-r-controle)] text-[var(--bureau-ink-muted)]">
              <Plus className="size-4" />
            </span>
          </div>
          {row(<ProjectSquare project="" name="Ritmo" size={20} />, 'Ritmo')}
          {row(<Plus />, t('bureau.addProject'))}
          <div className={MENU_SEPARATOR} />
          <MenuLabel>{t('bureau.tools')}</MenuLabel>
          {row(<Search />, t('bureau.search'), '⌘K')}
          {row(<AppIcon app="browser" />, t('bureau.app.browser'))}
          {row(<AppIcon app="tasks" />, t('bureau.app.tasks'), '⌘⇧⎋')}
          <div className={MENU_SEPARATOR} />
          <MenuLabel>{t('bureau.windows')}</MenuLabel>
          {row(<Grid />, t('bureau.overview'), 'F3')}
          {row(<Screen />, t('bureau.showDesktop'), '⌘D')}
        </div>
        <div className="flex flex-col gap-6">
          <DesktopToast square={<ProjectSquare project="" name="Basta" size={28} />} title={`${t('bureau.verb.question')} · Onboarding`} line={t('system.bureauToastLine')} tone="attention" onOpen={() => undefined} onClose={() => undefined} />
          <div className="flex items-start gap-2">
            <span className={DESKTOP_ICON} data-selected="">
              <ProjectSquare project="" name="Basta" count={2} />
              <span className={cn(DESKTOP_LABEL, 'text-[var(--bureau-ink-strong)]')}>Basta</span>
            </span>
            <span className={cn(DESKTOP_ICON, 'text-[var(--bureau-ink-muted)]')}>
              <span className="grid size-12 place-items-center rounded-[var(--bureau-r-icone)] border border-dashed border-[var(--bureau-filet-fort)]">
                <Plus className="size-4" />
              </span>
              <span className={cn(DESKTOP_LABEL, 'whitespace-normal')}>{t('bureau.addProject')}</span>
            </span>
            <span className={DESKTOP_ICON}>
              <TrashIcon full />
              <span className={cn(DESKTOP_LABEL, 'text-[var(--bureau-ink-strong)]')}>{t('trash.name')}</span>
            </span>
          </div>
        </div>
      </div>
      {/* The ⌃Tab card, picked, and an F3 card floating; then the trash's window, empty. */}
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex gap-2 rounded-[var(--bureau-r-menu)] border border-[var(--bureau-bord)] bg-[var(--bureau-fenetre)] p-2 shadow-[var(--bureau-ombre-menu)]">
          <WindowCard className="w-56" title="Onboarding" sub="Basta" project={{ path: '', name: 'Basta' }} state={{ word: t('mission.state.waiting'), dot: 'attention' }} picked />
          <WindowCard className="w-56" title={t('settings.title')} sub="Jarvis" />
        </div>
        <WindowCard className="w-[260px]" title="Onboarding" sub="Basta" project={{ path: '', name: 'Basta' }} state={{ word: t('mission.state.running'), dot: 'active' }} floating />
        <Sample title={t('trash.name')} width={520} height={240}>
          <div className="flex h-11 shrink-0 items-center gap-1.5 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-3">
            <Button variant="outline" size="sm" disabled>
              <Recycle />
              {t('trash.empty')}
            </Button>
            <Button variant="ghost" size="sm" className="text-[var(--bureau-ink-muted)]" disabled>
              <Trash2 />
              {t('trash.remove')}
            </Button>
            <Button variant="ghost" size="sm" className="text-[var(--bureau-ink-muted)]" disabled>
              <FolderOpen />
              {t('trash.finder')}
            </Button>
          </div>
          <EmptyState icon={Recycle} className="py-4">{t('trash.nothing')}</EmptyState>
          <div className="flex h-8 shrink-0 items-center gap-3 border-t border-[var(--bureau-filet)] px-5 font-mono text-small text-[var(--bureau-ink-muted)]">{t('trash.status', { count: 0, size: '0 Mo' })}</div>
        </Sample>
      </div>
      <div className="bureau-taches flex h-11 w-[860px] max-w-full items-center gap-2.5 px-2.5">
        <span className="bureau-demarrer flex h-[34px] items-center gap-2.5 px-2.5 text-body font-medium text-[var(--bureau-ink-strong)]">
          <TitleMark size={18} />
          Jarvis
        </span>
        <span className="bureau-onglets flex gap-0.5">
          <span className="bureau-onglet flex">
            <span className="bureau-tache flex h-[34px] items-center gap-2 px-3 text-body whitespace-nowrap" data-on="">
              <AppIcon app="settings" className="size-4" />
              {t('system.bureauBarIdle')}
            </span>
          </span>
          <span className="bureau-onglet flex">
            <span className="bureau-tache flex h-[34px] items-center gap-2 px-3 text-body whitespace-nowrap" data-live="">
              <ProjectSquare project="" name="Basta" size={16} />
              {t('system.bureauBarRunning')}
            </span>
          </span>
          <span className="bureau-onglet flex">
            <span className="bureau-tache flex h-[34px] items-center gap-2 px-3 text-body whitespace-nowrap" data-flash="">
              <ProjectSquare project="" name="Basta" size={16} />
              {t('system.bureauBarWaits')}
            </span>
          </span>
        </span>
        <span className="flex-1" />
        <span className="flex items-center gap-1">
          <span className="bureau-touche relative h-[22px] min-w-[22px]" data-on="">
            1<span className="absolute right-[3px] bottom-[3px] size-[3px] rounded-full bg-current opacity-70" />
          </span>
          <span className="bureau-touche h-[22px] min-w-[22px]">2</span>
        </span>
        <TaskbarPlayerView track={t('system.sampleTrack')} artist={t('system.sampleArtist')} playing onCommand={() => undefined} onOpen={() => undefined} />
        <span className="bureau-zone flex h-full items-center gap-1 pl-2.5 text-small text-[var(--bureau-ink-muted)]">
          <span className="grid size-7 place-items-center">
            <Notification className="size-4" />
          </span>
          <AiGaugeView plan={[{ kind: 'weekly_all', label: '', percent: 28, resetsAt: null, severity: 'ok' }]} />
          <span className="px-1.5 font-mono text-body tabular-nums text-[var(--bureau-ink)]">12:48</span>
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>{t('system.bureauGauge')}</Label>
        <div className="bureau-taches flex h-11 w-[560px] max-w-full items-center justify-end gap-3 px-2.5 text-small text-[var(--bureau-ink-muted)]">
          {[72, 14, 3].map((left) => (
            <AiGaugeView key={left} plan={[{ kind: 'weekly_all', label: '', percent: 100 - left, resetsAt: null, severity: 'ok' }]} />
          ))}
          <AiGaugeView plan={[]} />
        </div>
      </div>
    </div>
  )
}

/**
 * The window every screen shares: its title bar, its header band with the facts, its column, its page; then the rules
 * of the windowing (windows.ts) in five lines, and the snap preview on a small scene — a window dragged against the
 * right edge, the right half it will take drawn before it is let go.
 */
function WindowSection(): React.JSX.Element {
  const [entry, setEntry] = useState<'a' | 'b' | 'c'>('a')
  return (
    <div className="flex flex-col gap-5">
      <Sample title={t('system.windowSample.name')} width={560} height={300}>
        <WindowBand icon={<ProjectSquare project="" name="Basta" size={20} />} title={t('system.windowSample.name')} right={<span className="shrink-0 font-mono text-small text-state-attention-text">{t('mission.state.waiting')}</span>}>
          <Facts items={['main', t('projectWindow.count', { count: 4 }), t('projects.issues', { count: 4 })]} />
        </WindowBand>
        <div className="flex min-h-0 flex-1">
          <WindowColumn label={t('system.window')} width={160} entry={entry} onEntry={setEntry} groups={[{ entries: [{ id: 'a', name: t('system.windowSample.a'), count: 4 }] }, { entries: [{ id: 'b', name: t('system.windowSample.b') }, { id: 'c', name: t('system.windowSample.c') }] }]} />
          <div className="flex min-w-0 flex-1 flex-col gap-1 px-5 py-4">
            <h3 className="text-body font-medium text-[var(--strong-foreground)]">{t(`system.windowSample.${entry}`)}</h3>
            <p className="text-small text-[var(--bureau-ink-muted)]">{t('system.windowSample.body')}</p>
          </div>
        </div>
      </Sample>
      <div className="flex flex-col gap-1.5">
        <Label>{t('system.windowRules')}</Label>
        <ul className="flex max-w-[70ch] flex-col gap-1 text-body text-[var(--bureau-ink)]">
          {(['area', 'snap', 'release', 'memory', 'keys'] as const).map((k) => (
            <li key={k} className="flex gap-2">
              <span className="shrink-0 text-[var(--bureau-ink-faint)]">–</span>
              <span>{t(`system.windowRule.${k}`)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>{t('system.windowSnap')}</Label>
        <div className="relative h-[220px] w-[480px] max-w-full overflow-hidden bg-[var(--bureau-fond-uni)]">
          {/* The preview first: under the dragged window, as on the desktop. */}
          <div className="bureau-aimant" style={{ left: 240, top: 0, width: 240, height: 220 }} />
          <div className="bureau-fenetre absolute flex w-[220px] flex-col overflow-hidden" style={{ left: 252, top: 56 }}>
            <TitleBar title={t('system.windowSample.name')}>
              <WindowButton role="close" label={t('bureau.close')} />
              <WindowButton role="minimise" label={t('bureau.minimise')} />
              <WindowButton role="maximise" label={t('bureau.maximise')} />
            </TitleBar>
            <div className="h-20 bg-[var(--bureau-fenetre)]" />
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * The conversation (langage.md, « Les pièces de la conversation »), on two samples played through the chat's own
 * reducer: a window at work — your block, the prose, a burst folded, the rows, a command failed with its terminal, an
 * agent, the run's divider and its files, the live line with the mark breathing, the box with its facts —, then a long
 * reply read at rest, opened at its top: the mark at the turn's start, headings, lists, code, a quote, a table, the
 * action row as under the pointer (`hover`), the « new messages » pill over the box (`unseen`).
 */
function ConversationSection(): React.JSX.Element {
  const [sample] = useState(sampleConversation)
  // The composer's own tools, as a conversation draws them: its context at 42 %, its model and effort.
  const footer = (
    <>
      <span className="grid size-8 shrink-0 place-items-center">
        <ContextRing percent={42} />
      </span>
      <ModelButton name="Opus" effort="high" />
    </>
  )
  return (
    <div className="flex flex-wrap items-start gap-6">
      <Sample title={`${t('bureau.discussion')} · Basta`} width={760} height={640}>
        <ConversationPreview s={sample.working} since={sample.since} cwd={sample.cwd} header={<ConversationHeader project="/Users/theo/Sites/basta" name="Basta" facts={[t('system.sample.branch')]} />} footer={footer} />
      </Sample>
      <Sample title={`${t('bureau.discussion')} · Basta`} width={760} height={760}>
        <LongReply s={sample.reading} cwd={sample.cwd} footer={footer} />
      </Sample>
    </div>
  )
}

/** The long reply, scrolled to where its turn begins (a frame after the mount: set in the layout effect, the scroll didn't hold): the mark, then the reply down to the pill. */
function LongReply({ s, cwd, footer }: { s: ChatState; cwd: string; footer: React.ReactNode }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const scroller = box.current?.querySelector('.overflow-y-auto')
      const mark = [...(scroller?.querySelectorAll('.bureau-prose:has(> .bureau-voix)') ?? [])].at(-1)
      if (scroller && mark) scroller.scrollTop = mark.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 20
    })
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <div ref={box} className="flex min-h-0 flex-1 flex-col">
      <ConversationPreview s={s} cwd={cwd} header={<ConversationHeader project="/Users/theo/Sites/basta" name="Basta" facts={[t('system.sample.branch')]} />} footer={footer} hover unseen atTop />
    </div>
  )
}

/**
 * The crew: every member at 48 px with its trade, its four moments to replay; then a discussion where Jarvis sent two
 * of them and a third came back failed — the researcher's thread lives (its line changes, its count climbs, its
 * face acts on each step), then comes back and starts again; its thread is open beside, growing with it.
 */
function CrewSection(): React.JSX.Element {
  return (
    <div className="flex flex-col gap-6">
      <Label>{t('system.crewSample.roster')}</Label>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-2">
        {CREW_LIST.map((m) => (
          <RosterCard key={m.id} member={m} />
        ))}
      </div>
      <Label>{t('system.crewSample.inThread')}</Label>
      <CrewDiscussion />
    </div>
  )
}

const MOMENTS: Exclude<Moment, null>[] = ['arrive', 'act', 'done', 'fail']

function RosterCard({ member }: { member: Member }): React.JSX.Element {
  const [played, setPlayed] = useState<{ moment: Moment; n: number }>({ moment: 'arrive', n: 0 })
  return (
    <div className="flex items-center gap-3 border border-[var(--bureau-filet)] bg-[var(--bureau-fenetre)] p-3">
      <CrewAvatar key={played.n} member={member} size={48} moment={played.moment} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-body font-medium text-[var(--strong-foreground)]">{crewName(member)}</span>
        <span className="truncate font-mono text-small text-[var(--bureau-ink-faint)]">{t(`crew.${member.id}.trade` as never)}</span>
        <span className="flex gap-1">
          {MOMENTS.map((m) => (
            <button key={m} type="button" onClick={() => setPlayed((p) => ({ moment: m, n: p.n + 1 }))} className="px-1.5 font-mono text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:bg-[var(--bureau-survol)] hover:text-[var(--strong-foreground)]">
              {t(`system.crewSample.moments.${m}` as never)}
            </button>
          ))}
        </span>
      </div>
    </div>
  )
}

/** The sample's clock: one step every 1.8 s, the researcher back after the last, a pause, and again. */
function CrewDiscussion(): React.JSX.Element {
  const steps = t('system.crewSample.now').split('|')
  const [step, setStep] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setStep((k) => (k >= steps.length + 3 ? 0 : k + 1)), 1800)
    return () => clearInterval(timer)
  }, [steps.length])
  const back = step >= steps.length
  const researcher = crewOf('researcher')
  const reviewer = crewOf('reviewer')
  const implementer = crewOf('implementer')
  const reviewerBack = step >= 4
  const [open, setOpen] = useState(true)
  const working = [...(back ? [] : [{ member: researcher, now: steps[step] }]), ...(reviewerBack ? [] : [{ member: reviewer, now: t('system.crewSample.task2') }])]
  return (
    <Sample title={`${t('bureau.discussion')} · Basta`} width={1180} height={660}>
      <TitleSlot.Provider value={null}>
        <ConversationHeader project="/Users/theo/Sites/basta" name="Basta" facts={[t('system.sample.branch')]} crew={<CrewPresence members={working} />} />
      </TitleSlot.Provider>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-6">
          <div className="ml-auto max-w-[75%] bg-[var(--bureau-bubble)] px-4 py-2.5 text-reading text-[var(--strong-foreground)]">{t('system.crewSample.you')}</div>
          <Prose text={t('system.crewSample.prose')} className="text-reading" />
          <div className="flex flex-col gap-3">
            <ThreadCard
              key={step === 0 ? 'again' : 'on'}
              member={researcher}
              task={t('system.crewSample.task1')}
              state={back ? 'done' : 'working'}
              now={steps[Math.min(step, steps.length - 1)]}
              report={back ? t('system.crewSample.report1') : undefined}
              actions={Math.min(step + 1, steps.length)}
              elapsedMs={(Math.min(step, steps.length) + 1) * 9_000}
              moment={back ? (step === steps.length ? 'done' : null) : step === 0 ? 'arrive' : 'act'}
              open={open}
              onOpen={() => setOpen((o) => !o)}
            />
            <ThreadCard member={reviewer} task={t('system.crewSample.task2')} state={reviewerBack ? 'done' : 'working'} now={t('system.sample.agentNow')} report={reviewerBack ? t('system.crewSample.report2') : undefined} actions={reviewerBack ? 9 : 4} elapsedMs={reviewerBack ? 41_000 : 22_000} moment={step === 4 ? 'done' : null} />
            <ThreadCard member={implementer} task={t('system.crewSample.task3')} state="failed" report={t('system.crewSample.report3')} actions={23} elapsedMs={252_000} />
          </div>
        </div>
        {open && (
          <div className="w-[480px] shrink-0 border-l border-[var(--bureau-filet)]">
            <ThreadPane member={researcher} task={t('system.crewSample.task1')} state={back ? 'done' : 'working'} sentAt="14:09" elapsedMs={(Math.min(step, steps.length) + 1) * 9_000} onClose={() => setOpen(false)}>
              <AgentWorkOf log={sampleThread(Math.min(step, steps.length) + 2)} cwd="/Users/theo/Sites/basta" />
            </ThreadPane>
          </div>
        )}
      </div>
    </Sample>
  )
}

/** The question card on three samples: one waiting, a round of two, and the question once answered. */
function QuestionSection(): React.JSX.Element {
  const [sample] = useState(sampleConversation)
  return (
    <div className="flex flex-wrap items-start gap-6">
      <Sample title={`${t('bureau.discussion')} · Basta`} width={760} height={640}>
        <ConversationPreview s={sample.asking} ask={sample.ask} cwd={sample.cwd} onReply={() => undefined} />
      </Sample>
      <Sample title={`${t('bureau.discussion')} · Basta`} width={760} height={560}>
        <ConversationPreview s={sample.asking} ask={sample.round} answered={{ 0: t('system.sample.optionA') }} cwd={sample.cwd} onReply={() => undefined} />
      </Sample>
      <Sample title={`${t('bureau.discussion')} · Basta`} width={760} height={400}>
        <ConversationPreview s={sample.answered} cwd={sample.cwd} />
      </Sample>
    </div>
  )
}

/** The mission's window on a sample: its head, its tabs, its tickets on the board, the journal, the files, the releases, the plan, a ticket's head. */
function MissionSection(): React.JSX.Element {
  const [mission] = useState(sampleMission)
  return (
    <Sample title={`${mission.mission.title} - Basta`} width={960}>
      <MissionHeader mission={mission.mission} projectName="Basta" asking={false} diff={{ plus: 124, minus: 9 }} onStopAll={() => undefined} onShowReleases={() => undefined} />
      <MissionTabs current="tickets" />
      <div className="h-[300px]">
        <TicketBoard mission={mission.mission} ctx={mission.ctx} now={Date.now()} onOpen={() => undefined} selected="t2" />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(200px,38%)] border-t border-[var(--bureau-filet)]">
        <div className="flex min-h-0 flex-col">
          <PaneTitle>{t('mission.live.agents')}</PaneTitle>
          <AgentsLive mission={mission.mission} ctx={mission.ctx} events={mission.events} />
        </div>
        <div className="flex min-h-0 flex-col border-l border-[var(--bureau-filet)]">
          <PaneTitle>{t('mission.live.files')}</PaneTitle>
          <FileRows files={mission.files} />
        </div>
      </div>
      <div className="border-t border-[var(--bureau-filet)]">
        <ReleaseList r={mission.releases} mission={mission.mission} ctx={mission.ctx} />
      </div>
      <div className="border-t border-[var(--bureau-filet)]">
        <PlanView text={mission.plan} document={<div className="px-4 py-3"><Prose text={mission.plan} /></div>} />
      </div>
      {/* A ticket's own head (TicketHead), as the mission's window shows it: « ← Tickets › BAS-3 · its title », its state once, what it waits for, its steps as a bar. */}
      <div className="border-t border-[var(--bureau-filet)]">
        <TicketHead ticket={mission.mission.tickets[2]} mission={mission.mission} ctx={mission.ctx} onBack={() => undefined} />
      </div>
    </Sample>
  )
}

/** The project's window on a sample: its header band, its column with one entry chosen, its missions in one list. */
function ProjectSection(): React.JSX.Element {
  const [sampleProj] = useState(sampleProject)
  const [entry, setEntry] = useState<ProjectEntry>('missions')
  const open = sampleProj.missions.filter((m) => m.status !== 'done').length
  return (
    <Sample title={sampleProj.name} width={760} height={470}>
      <ProjectFrame
        project="/Users/theo/Sites/basta"
        name={sampleProj.name}
        facts={[{ icon: Icons.GitBranch, text: sampleProj.branch, mono: true }, { icon: Icons.Task, text: t('projectWindow.count', { count: open }) }, { icon: Icons.InfoIcon, text: t('projects.issues', { count: 4 }) }]}
        waiting
        entry={entry}
        onEntry={setEntry}
        open={open}
      >
        {entry === 'missions' ? (
          <MissionsPane missions={sampleProj.missions} projectName={sampleProj.name} onOpen={() => undefined} onStart={() => undefined} />
        ) : (
          <PaneHead icon={{ overview: Icons.LayoutDashboard, foundation: Book, memory: Icons.Brain, figma: LogoFigma, secrets: KeyRound, mcp: Plug }[entry]} title={t(`appSidebar.${entry}`)} lead={t(`projectWindow.lead.${entry}`)} />
        )}
      </ProjectFrame>
    </Sample>
  )
}

/** The installer on a sample: the steps in the column, the reading page with its facts, what Jarvis understood, its live line. */
function InstallerSection(): React.JSX.Element {
  const [setup] = useState(sampleSetup)
  return (
    <Sample title={`${t('bureau.app.setup')} - ${t('system.setupSample.name')}`} width={880} height={600}>
      <InstallerFrame
        title={setup.title}
        steps={setup.steps}
        heading={t('assistant.step.reading')}
        lead={t('assistant.reading.sub', { name: t('system.setupSample.name') })}
        hint={t('assistant.hint.reading')}
        buttons={<InstallerButtons onClose={() => undefined} closeLabel={t('common.close')} onBack={() => undefined} onNext={() => undefined} />}
      >
        <FactRows rows={setup.facts.map(([label, value], i) => [label, value, [Folder, GitBranch, Code][i]])} />
        <section className="flex max-w-[70ch] flex-col gap-1">
          <PageTitle>{t('assistant.step.understood')}</PageTitle>
          <Prose text={setup.understood} className="text-body text-[var(--bureau-ink-muted)]" />
        </section>
        <section className="flex flex-col gap-1">
          <NowLine s={setup.reading} since={setup.since} cwd={setup.cwd} className="mx-0 max-w-none px-0 pt-0 pb-0" />
          <ToolRows items={setup.reading.items} cwd={setup.cwd} />
        </section>
      </InstallerFrame>
    </Sample>
  )
}

/** The settings' window on a sample: the band, the grouped column, a section with its rows and their controls. */
function SettingsSample(): React.JSX.Element {
  const [entry, setEntry] = useState('jarvis')
  const [language, setLanguage] = useState('fr')
  const [on, setOn] = useState(true)
  return (
    <Sample title={t('settings.title')} width={760} height={460}>
      <WindowBand title={t('settings.title')}>
        <Facts items={['Jarvis 0.1.0', '3e004ad']} />
      </WindowBand>
      <div className="flex min-h-0 flex-1">
        <WindowColumn
          label={t('settings.nav')}
          entry={entry}
          onEntry={setEntry}
          groups={[
            { title: t('settings.groups.atelier'), entries: [{ id: 'appearance', name: t('settings.sections.appearance'), icon: Icons.Palette }, { id: 'jarvis', name: t('settings.sections.jarvis'), icon: Bot }, { id: 'phone', name: t('settings.sections.phone'), icon: Icons.Smartphone }] },
            { title: t('settings.groups.accounts'), entries: [{ id: 'claude', name: t('settings.sections.claude'), icon: Icons.UserAvatar }, { id: 'github', name: t('settings.sections.github'), icon: Icons.LogoGithub }] },
          ]}
        />
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto px-6 py-5">
          <SettingsSection icon={Bot} title={t('settings.sections.jarvis')} lead={t('system.settingsSample.lead')}>
            <RowGroup>
              <SettingsRow label={t('system.settingsSample.a')} description={t('system.settingsSample.aHelp')}>
                <Segments label={t('system.settingsSample.a')} value={language} onChoose={setLanguage} options={[{ id: 'fr', name: 'Français' }, { id: 'en', name: 'English' }]} />
              </SettingsRow>
              <SettingsRow label={t('system.settingsSample.b')} description={t('system.settingsSample.bHelp')}>
                <Checkbox checked={on} onCheckedChange={(v) => setOn(v === true)} aria-label={t('system.settingsSample.b')} />
              </SettingsRow>
              <SettingsRow label={t('system.settingsSample.c')} description={t('system.settingsSample.cHelp')}>
                <Button variant="outline" size="sm">
                  {t('settings.editors.makeDefault')}
                </Button>
              </SettingsRow>
            </RowGroup>
          </SettingsSection>
        </div>
      </div>
    </Sample>
  )
}

/** The rows of a list in their states: at rest, chosen, waiting on you; a group title with its count; a folded group; an empty list. */
function ListsSection(): React.JSX.Element {
  const row = (dot: 'todo' | 'active' | 'attention' | 'success', words: string, on = false, waits = false): React.JSX.Element => (
    <span data-on={on ? '' : undefined} data-ton={waits ? 'attention' : undefined} className={cn('bureau-rang flex h-8 items-center gap-2.5 px-4', waits && 'my-0.5')}>
      <Dot state={dot} />
      <span className={cn('max-w-[50%] shrink-0 truncate text-body', waits || on ? 'text-[var(--strong-foreground)]' : 'text-[var(--reading-foreground)]')}>{words}</span>
      <span className="min-w-0 flex-1 truncate font-mono text-small text-[var(--bureau-ink-muted)]">{t('system.list.now')}</span>
      <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums">2/4</span>
      <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)]">4 min</span>
    </span>
  )
  return (
    <Sample title={t('system.lists')} width={640}>
      <div className="flex flex-col py-1.5">
        <PaneTitle count={3}>{t('system.list.group')}</PaneTitle>
        {row('active', t('system.list.rest'))}
        {row('active', t('system.list.chosen'), true)}
        {row('attention', t('system.list.waits'), false, true)}
        <span className="flex h-7 shrink-0 items-center gap-1.5 px-4 font-mono text-small text-[var(--bureau-ink-muted)]">
          <Icons.ChevronRight className="size-3 shrink-0 text-[var(--bureau-ink-faint)]" />
          <span>{t('system.list.groupDone')}</span>
          <span className="text-[var(--bureau-ink-faint)] tabular-nums">12</span>
        </span>
        <EmptyRow className="px-4">{t('system.list.empty')}</EmptyRow>
      </div>
    </Sample>
  )
}

/** shadcn's controls in the language: the buttons, a field, a text, a select, a box, two radios, text tabs, a dialog and the error box. */
function ButtonsSection(): React.JSX.Element {
  const [error, setError] = useState(false)
  const [checked, setChecked] = useState(true)
  const [radio, setRadio] = useState('a')
  const [tab, setTab] = useState('a')
  const [seg, setSeg] = useState('a')
  return (
    <div className="flex max-w-[640px] flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="xs" className="h-7 px-3 text-body">{t('system.button.main')}</Button>
        <Button variant="outline" size="xs" className="h-7 px-2.5 text-body">{t('system.button.outline')}</Button>
        <Button variant="ghost" size="xs" className="h-7 px-2.5 text-body">{t('system.button.ghost')}</Button>
        <Button variant="destructive" size="xs" className="h-7 px-3 text-body">{t('system.button.danger')}</Button>
        <Button variant="ghost" size="icon-md" className="text-[var(--bureau-ink-muted)]" aria-label={t('browser.reload')}>
          <Icons.RotateCw />
        </Button>
        <Segments label="segments" value={seg} onChoose={setSeg} options={[{ id: 'a', name: t('system.button.tabA') }, { id: 'b', name: t('system.button.tabB') }]} />
      </div>
      <div className="grid grid-cols-[140px_minmax(0,1fr)] items-center gap-x-4 gap-y-3">
        <Label>{t('system.button.field')}</Label>
        <Input defaultValue={t('system.button.fieldValue')} className="h-7 max-w-[280px] font-mono text-small" aria-label={t('system.button.field')} />
        <Label>{t('system.button.area')}</Label>
        <Textarea defaultValue={t('system.button.areaValue')} className="max-w-[420px]" aria-label={t('system.button.area')} />
        <Label>{t('system.button.select')}</Label>
        <Select defaultValue="a">
          <SelectTrigger size="sm" className="w-[220px]" aria-label={t('system.button.select')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="a">{t('system.button.radioA')}</SelectItem>
            <SelectItem value="b">{t('system.button.radioB')}</SelectItem>
          </SelectContent>
        </Select>
        <Label>{t('system.button.check')}</Label>
        <label className="flex items-center gap-2 text-body text-[var(--reading-foreground)]">
          <Checkbox checked={checked} onCheckedChange={(v) => setChecked(v === true)} />
          {t('system.button.check')}
        </label>
        <Label>Radio</Label>
        <RadioGroup value={radio} onValueChange={setRadio} className="flex gap-4">
          {(['a', 'b'] as const).map((k) => (
            <label key={k} className="flex items-center gap-2 text-body text-[var(--reading-foreground)]">
              <RadioGroupItem value={k} />
              {t(`system.button.radio${k.toUpperCase() as 'A' | 'B'}`)}
            </label>
          ))}
        </RadioGroup>
      </div>
      <Tabs value={tab} onValueChange={setTab} className="max-w-[420px]">
        <TabsList>
          <TabsTrigger value="a">{t('system.button.tabA')}</TabsTrigger>
          <TabsTrigger value="b">{t('system.button.tabB')}</TabsTrigger>
          <TabsTrigger value="c">{t('system.button.tabC')}</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="flex flex-wrap items-center gap-2">
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline" size="xs" className="h-7 px-2.5 text-body">{t('system.button.dialog')}</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[440px]">
            <DialogHeader>
              <DialogTitle>{t('system.button.dialogTitle')}</DialogTitle>
              <DialogDescription>{t('system.button.dialogLine')}</DialogDescription>
            </DialogHeader>
            <p className="text-body text-[var(--reading-foreground)]">{t('system.button.dialogBody')}</p>
            <DialogFooter showCloseButton>
              <Button size="xs" className="h-7 px-3 text-body">{t('system.button.main')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Button variant="outline" size="xs" className="h-7 px-2.5 text-body" onClick={() => setError(true)}>
          {t('system.button.error')}
        </Button>
        <ErrorDialog open={error} title={t('app.readFailed')} line={t('app.readFailedLine')} detail="ENOENT: no such file or directory, scandir '~/Sites/projets'" onRetry={() => undefined} onClose={() => setError(false)} />
      </div>
    </div>
  )
}

/** The closed vocabulary: the five tones with their dot and word, each hue once; then the words of a mission, of a ticket, of a session. */
function StatesSection(): React.JSX.Element {
  const tones: { dot: 'neutral' | 'active' | 'attention' | 'success' | 'danger'; word: string; cls: string }[] = [
    { dot: 'neutral', word: t('design.state.pending'), cls: 'text-[var(--bureau-ink-muted)]' },
    { dot: 'active', word: t('mission.state.running'), cls: 'text-state-active-text' },
    { dot: 'attention', word: t('mission.state.waiting'), cls: 'text-state-attention-text' },
    { dot: 'success', word: t('design.state.done'), cls: 'text-state-success-text' },
    { dot: 'danger', word: t('design.state.error'), cls: 'text-state-danger-text' },
  ]
  const missionWords = ['discussion', 'running', 'paused', 'done', 'waiting'] as const
  const ticketStates: StateName[] = ['todo', 'inProgress', 'waitingOnYou', 'toReview']
  const sessionStates: StateName[] = ['pending', 'active', 'waitingOnYou', 'error', 'done', 'stopped']
  return (
    <div className="flex max-w-[640px] flex-col gap-5">
      <div className="flex flex-col">
        {tones.map((x) => (
          <span key={x.dot} className="flex h-8 items-center gap-3 px-1">
            <Dot state={x.dot} />
            <span className={cn('w-28 font-mono text-small', x.cls)}>{x.word}</span>
            <span className="text-small text-[var(--bureau-ink-muted)]">{t(`system.tone.${x.dot}`)}</span>
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>{t('bureau.gadget')}</Label>
        <div className="flex flex-wrap items-center gap-4 px-1">
          {missionWords.map((k) => (
            <span key={k} className={cn('flex items-center gap-1.5 font-mono text-small', k === 'waiting' ? 'text-state-attention-text' : 'text-[var(--bureau-ink-muted)]')}>
              <Dot state={k === 'waiting' ? 'attention' : k === 'running' ? 'active' : k === 'done' ? 'success' : 'neutral'} />
              {t(`mission.state.${k}`)}
            </span>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>{t('bureau.tab.tickets')}</Label>
        <div className="flex flex-wrap items-center gap-4 px-1">
          {ticketStates.map((s) => (
            <StateLabel key={s} state={s} />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>{t('taskManager.agents')}</Label>
        <div className="flex flex-wrap items-center gap-4 px-1">
          {sessionStates.map((s) => (
            <StateLabel key={s} state={s} label={STATES[s].word} />
          ))}
        </div>
      </div>
    </div>
  )
}

/** The Carbon icons the app draws: the screens' first, then every one the code names. */
function IconsSection(): React.JSX.Element {
  const apps: AppIconId[] = ['settings', 'system', 'tasks', 'foundation', 'memory', 'figma', 'secrets', 'mcp', 'device', 'setup', 'revise', 'trash', 'browser', 'ticket']
  const all = Object.entries(Icons).filter((e): e is [string, Icons.LucideIcon] => typeof e[1] === 'function')
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-1">
        {apps.map((a) => (
          <span key={a} className="flex h-7 items-center gap-2.5 rounded-[var(--bureau-r-item)] px-1.5 text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:bg-[var(--bureau-survol)]">
            <AppIcon app={a} className="size-4" />
            <span className="truncate font-mono text-small">{a}</span>
          </span>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-1">
        {all.map(([name, Icon]) => (
          <span key={name} className="flex h-7 items-center gap-2.5 rounded-[var(--bureau-r-item)] px-1.5 text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:bg-[var(--bureau-survol)]">
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className="truncate font-mono text-small">{name}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

/** The scale: six sizes named by what they serve, in Geist; then Geist Mono for what comes from the machine. */
function TypographySection(): React.JSX.Element {
  const scale = [
    { k: 'micro', cls: 'text-caption', px: '11 / 16' },
    { k: 'note', cls: 'text-small', px: '12 / 16' },
    { k: 'ui', cls: 'text-body', px: '13 / 20' },
    { k: 'lecture', cls: 'text-reading', px: '14 / 22' },
    { k: 'page', cls: 'text-heading font-semibold', px: '15 / 20' },
    { k: 'titre', cls: 'text-title font-semibold', px: '20 / 1.25' },
  ] as const
  return (
    <div className="flex max-w-[720px] flex-col gap-5">
      <div className="flex flex-col">
        {scale.map((x) => (
          <span key={x.k} className="grid grid-cols-[96px_72px_minmax(0,1fr)] items-baseline gap-4 py-2">
            <span className="font-mono text-small text-[var(--bureau-ink-faint)]">{x.k}</span>
            <span className="font-mono text-small text-[var(--bureau-ink-faint)] tabular-nums">{x.px}</span>
            <span className="flex min-w-0 flex-col">
              <span className={cn(x.cls, 'text-[var(--strong-foreground)]')}>{t('system.type.sample')}</span>
              <span className="text-small text-[var(--bureau-ink-muted)]">{t(`system.type.${x.k}`)}</span>
            </span>
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <Label>Geist Mono</Label>
        <Facts items={['Basta', 'feat/jauge-ia', '…/worktrees/basta/jauge-ia']} diff={{ plus: 124, minus: 9 }} />
        <span className="flex items-center gap-3">
          <Ident>BAS-12</Ident>
          <Ident>a41f2c9</Ident>
          <span className="font-mono text-small text-[var(--bureau-ink-muted)]">2 min 13 s · 42 k · 1,2 M</span>
          <Shortcut keys="⌘K" />
          <Shortcut keys="⌃Tab" />
        </span>
        <span className="font-mono text-small text-[var(--reading-foreground)]">{t('system.type.mono')}</span>
      </div>
    </div>
  )
}
