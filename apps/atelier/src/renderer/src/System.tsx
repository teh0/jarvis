import { useState } from 'react'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { STATES, StateLabel, type StateName } from '@/components/design/state'
import { SettingsRow, SettingsSection, RowGroup, Segments } from '@/components/design/settings'
import { MissionPicture, type Statut } from '@/components/bureau/missionPicture'
import { Og, OG_NAMES } from '@/components/bureau/og'
import { TitleBar, TitleMark, WindowButton } from '@/components/bureau/window'
import { DesktopToast } from '@/components/bureau/toast'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { AppIcon } from '@/components/bureau/appIcon'
import { AiGaugeView } from '@/components/bureau/aiGauge'
import { ErrorDialog } from '@/components/bureau/errorDialog'
import { TrashIcon } from './Trash'
import { TaskbarPlayerView } from './TaskbarPlayer'
import { Progress } from '@/components/ui/progress'
import { UsageBreakdown } from './SessionUsage'
import { ConversationPreview, ConversationHeader, NowLine } from './ChatThread'
import { sampleConversation } from '@/components/design/conversationSample'
import { sampleMission } from '@/components/design/missionSample'
import { sampleProject } from '@/components/design/projectSample'
import { sampleSetup } from '@/components/design/setupSample'
import { FactRows, InstallerButtons, InstallerFrame, PageTitle, ToolRows } from '@/components/bureau/installer'
import { ProjectFrame, MissionsPane } from './ProjectWindow'
import { ProjectIcon } from '@/components/design/projectIcon'
import { MissionHeader } from '@/components/bureau/missionHeader'
import type { ProjectEntry } from '@/components/bureau/windows'
import { TicketList } from './MissionExplorer'
import { AgentsLive, FileRows, PaneTitle, StepsLine } from './MissionDashboard'
import { ReleaseList } from './MissionReleases'
import PlanView from './PlanView'
import { Prose } from '@/components/design/prose'
import { Facts } from '@/components/design/misc'

/**
 * Jarvis's design system, in Jarvis itself (langage.md, « Jarvis OS », direction of 2026-10-25): every piece of the
 * bureau shown live, with the app's own styles — the desktop's pieces first (the window's chrome, the bar's button in
 * its three states, the toast, the square), then the window, the buttons, the tabs, the states, the pictures, the
 * icons, the conversation's pieces, the console. The rules are written in docs/design/langage.md; this page shows
 * them. A new piece of the language comes here first.
 */
export default function System(): React.JSX.Element {
  const [tab, setTab] = useState('a')
  const [seg, setSeg] = useState<'a' | 'b' | 'c'>('b')
  const [error, setError] = useState(false)
  const statuts: Statut[] = ['disponible', 'actif', 'attention', 'danger', 'termine']
  const [sample] = useState(sampleConversation)
  const [mission] = useState(sampleMission)
  const [sampleProj] = useState(sampleProject)
  const [setup] = useState(sampleSetup)
  const [entry, setEntry] = useState<ProjectEntry>('missions')
  return (
    <div className="flex flex-col">
      <header className="bureau-bandeau flex items-center gap-3 px-4 py-3">
        <MissionPicture logo statut="disponible" size={48} />
        <span className="flex flex-col">
          <b className="text-[15px] font-semibold">{t('system.title')}</b>
          <span className="text-[12px] text-[var(--bureau-encre-douce)]">{t('system.lead')}</span>
        </span>
      </header>
      <div className="flex flex-col gap-6 px-5 py-5">
        {/* The desktop (langage.md, « Jarvis OS »): two windows' chrome, one with the focus; a bar with a button in each
            of its three states; a toast; a project's square, one of them waiting on you, and the trash. */}
        <SettingsSection title={t('system.bureau')}>
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-4">
              {(['focused', 'hover', 'blurred'] as const).map((k) => (
                <div key={k} className="bureau-fenetre flex w-[240px] flex-col overflow-hidden" data-inactive={k === 'blurred' ? '' : undefined}>
                  <TitleBar title={t(`system.bureauWindow.${k}`)}>
                    {/* `data-hover` on the group: the glyphs, as under the pointer. */}
                    <span className="bureau-feux contents" data-hover={k === 'hover' ? '' : undefined}>
                      <WindowButton role="minimise" label={t('bureau.minimise')} />
                      <WindowButton role="maximise" label={t('bureau.maximise')} />
                      <WindowButton role="close" label={t('bureau.close')} />
                    </span>
                  </TitleBar>
                  <div className="h-16 bg-[var(--bureau-fenetre)]" />
                </div>
              ))}
            </div>
            <div className="bureau-taches flex h-10 w-[560px] items-center gap-1 px-2">
              <span className="bureau-demarrer flex h-8 items-center gap-2 px-2 text-ui font-medium">
                <span className="bureau-carre grid size-5 place-items-center" data-logo="" aria-hidden>
                  <TitleMark />
                </span>
                Jarvis
              </span>
              <span className="bureau-onglets flex px-1">
                <span className="bureau-onglet flex">
                  <span className="bureau-tache flex h-8 items-center gap-2 px-3 text-ui whitespace-nowrap" data-on="">
                    <AppIcon app="settings" className="size-4" />
                    {t('system.bureauBarIdle')}
                  </span>
                </span>
                <span className="bureau-onglet flex">
                  <span className="bureau-tache flex h-8 items-center gap-2 px-3 text-ui whitespace-nowrap" data-live="">
                    <ProjectSquare project="" name="Basta" size={16} />
                    {t('system.bureauBarRunning')}
                  </span>
                </span>
                <span className="bureau-onglet flex">
                  <span className="bureau-tache flex h-8 items-center gap-2 px-3 text-ui whitespace-nowrap" data-flash="">
                    <ProjectSquare project="" name="Basta" size={16} />
                    {t('system.bureauBarWaits')}
                  </span>
                </span>
              </span>
              <span className="ml-auto px-1.5 font-mono text-note text-[var(--bureau-encre-douce)]">12:48</span>
            </div>
            {/* The AI gauge in the bar's zone: wide, amber under 20 %, red under 5 %, and empty with no plan known. */}
            <div className="flex flex-col gap-1.5">
              <span className="text-note text-[var(--bureau-encre-douce)]">{t('system.bureauGauge')}</span>
              <div className="bureau-taches flex h-10 w-[560px] items-center justify-end gap-3 px-2 text-note text-[var(--bureau-encre-douce)]">
                {[72, 14, 3].map((left) => (
                  <AiGaugeView key={left} plan={[{ kind: 'weekly_all', label: '', percent: 100 - left, resetsAt: null, severity: 'ok' }]} />
                ))}
                <AiGaugeView plan={[]} />
              </div>
            </div>
            <div className="flex flex-wrap items-start gap-6">
              <DesktopToast square={<ProjectSquare project="" name="Basta" size={32} />} title={`${t('bureau.verb.question')} · Onboarding`} line={t('system.bureauToastLine')} onOpen={() => undefined} onClose={() => undefined} />
              <span className="bureau-icone grid w-20 justify-items-center gap-2 px-1 pt-2 pb-1.5 text-center">
                <ProjectSquare project="" name="Basta" count={2} />
                <span className="text-ui leading-none">Basta</span>
              </span>
              <span className="bureau-icone grid w-20 justify-items-center gap-2 px-1 pt-2 pb-1.5 text-center">
                <TrashIcon full />
                <span className="text-ui leading-none">{t('trash.name')}</span>
              </span>
            </div>
          </div>
        </SettingsSection>

        <SettingsSection title={t('system.window')}>
          <div className="bureau-fenetre flex w-[420px] flex-col overflow-hidden">
            <TitleBar title={t('system.windowTitle')}>
              <WindowButton role="minimise" label={t('bureau.minimise')} />
              <WindowButton role="maximise" label={t('bureau.maximise')} />
              <WindowButton role="close" label={t('bureau.close')} />
            </TitleBar>
            <div className="bureau-outils flex h-8 items-center gap-0.5 px-1.5">
              <button type="button" aria-pressed className="bureau-outil flex h-6 items-center gap-1.5 px-2 text-[12px]">
                <Og name="ticket" /> Tickets
              </button>
              <button type="button" className="bureau-outil flex h-6 items-center gap-1.5 px-2 text-[12px]">
                <Og name="terminal" /> Flux
              </button>
            </div>
            <div className="bg-[var(--bureau-fenetre)] px-3 py-4 text-[13px]">{t('system.windowBody')}</div>
            <div className="bureau-statut flex h-[22px] items-center px-3 text-[11px] text-[var(--bureau-encre-douce)]">{t('system.windowStatus')}</div>
          </div>
        </SettingsSection>

        <SettingsSection title={t('system.buttons')}>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" className="h-7">{t('system.main')}</Button>
            <Button variant="outline" size="sm" className="h-7 text-[12px]">{t('system.gel')}</Button>
            <Button variant="destructive" size="sm" className="h-7">{t('system.destroy')}</Button>
            <Button variant="default" size="sm" className="h-7 gap-1.5 text-[12px]"><Og name="tick" size={14} />{t('round.send')}</Button>
            <button type="button" className="bureau-outil flex h-6 items-center gap-1.5 px-2 text-[12px]"><Og name="bell" />Wizz</button>
            <button type="button" className="bureau-nav-rond grid size-7 place-items-center text-[13px]">←</button>
            <Segments value={seg} onChoose={setSeg} label="segments" options={[{ id: 'a', name: 'Clair' }, { id: 'b', name: 'Bureau' }, { id: 'c', name: 'Système' }]} />
          </div>
        </SettingsSection>

        <SettingsSection title={t('system.tabs')}>
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="a"><Og name="ticket" size={14} /> Ticket</TabsTrigger>
              <TabsTrigger value="b"><Og name="script-text" size={14} /> Plan</TabsTrigger>
              <TabsTrigger value="c"><Og name="traffic-light" size={14} /> Démo</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="mt-3 grid max-w-[420px] grid-cols-6 gap-1">
            {(['fait', 'fait', 'actif', undefined, undefined, undefined] as const).map((e, i) => (
              <span key={i} className="bureau-etape h-[9px]" data-etat={e} />
            ))}
          </div>
        </SettingsSection>

        <SettingsSection title={t('system.states')}>
          <RowGroup>
            {(Object.keys(STATES) as StateName[]).map((s) => (
              <SettingsRow key={s} label={<StateLabel state={s} large />} description={s} />
            ))}
          </RowGroup>
        </SettingsSection>

        <SettingsSection title={t('system.pictures')}>
          <div className="flex flex-wrap items-end gap-4">
            {statuts.map((s) => (
              <span key={s} className="flex flex-col items-center gap-1 text-[11px] text-[var(--bureau-encre-douce)]">
                <MissionPicture statut={s} cells={['livre', 'livre', 'actif', 'attention', 'avenir', 'avenir']} size={48} />
                {t(`messenger.statut.${s}`)}
              </span>
            ))}
          </div>
        </SettingsSection>

        {/* The conversation (langage.md, « Les pièces de la conversation », 2026-10-25), on a sample played through the chat's
            own reducer: a window at work — your block, the prose, a burst folded, the rows, a command failed with its
            terminal, an agent, the run's divider and its files, the live line, the box with its facts —, then the same
            window when a question waits, a round of two, and the question once answered. */}
        <SettingsSection title={t('system.conversation')}>
          <p className="mb-3 max-w-[70ch] text-note text-[var(--bureau-encre-douce)]">{t('system.conversationLead')}</p>
          <div className="flex flex-wrap items-start gap-6">
            <div className="bureau-fenetre flex h-[640px] w-[760px] flex-col overflow-hidden">
              <TitleBar title={`${t('bureau.discussion')} · Basta`}>
                <WindowButton role="minimise" label={t('bureau.minimise')} />
                <WindowButton role="maximise" label={t('bureau.maximise')} />
                <WindowButton role="close" label={t('bureau.close')} />
              </TitleBar>
              <div className="min-h-0 flex-1 bg-[var(--bureau-fenetre)]">
                <ConversationPreview
                  s={sample.working}
                  since={sample.since}
                  cwd={sample.cwd}
                  header={<ConversationHeader facts={['Basta', t('system.sample.branch')]} />}
                  footer={
                    <>
                      <span>claude-opus-5-5 · {t('chatView.context', { percent: 42 })}</span>
                      <span className="flex-1" />
                      <span>{t('sessionUsage.tokens', { tokens: '84 k' })}</span>
                    </>
                  }
                />
              </div>
            </div>
            {/* A question waiting: the card with its rail, three choices, why I ask. */}
            <div className="bureau-fenetre flex h-[640px] w-[760px] flex-col overflow-hidden">
              <TitleBar title={`${t('bureau.discussion')} · Basta`}>
                <WindowButton role="minimise" label={t('bureau.minimise')} />
                <WindowButton role="maximise" label={t('bureau.maximise')} />
                <WindowButton role="close" label={t('bureau.close')} />
              </TitleBar>
              <div className="min-h-0 flex-1 bg-[var(--bureau-fenetre)]">
                <ConversationPreview s={sample.asking} ask={sample.ask} cwd={sample.cwd} onReply={() => undefined} />
              </div>
            </div>
            {/* A round of two: the first folded on its answer, the second open with several answers to tick. */}
            <div className="bureau-fenetre flex h-[560px] w-[760px] flex-col overflow-hidden">
              <TitleBar title={`${t('bureau.discussion')} · Basta`}>
                <WindowButton role="minimise" label={t('bureau.minimise')} />
                <WindowButton role="maximise" label={t('bureau.maximise')} />
                <WindowButton role="close" label={t('bureau.close')} />
              </TitleBar>
              <div className="min-h-0 flex-1 bg-[var(--bureau-fenetre)]">
                <ConversationPreview s={sample.asking} ask={sample.round} answered={{ 0: t('system.sample.optionA') }} cwd={sample.cwd} onReply={() => undefined} />
              </div>
            </div>
            {/* The question answered: its card folded to one grey line, the turn gone on. */}
            <div className="bureau-fenetre flex h-[400px] w-[760px] flex-col overflow-hidden">
              <TitleBar title={`${t('bureau.discussion')} · Basta`}>
                <WindowButton role="minimise" label={t('bureau.minimise')} />
                <WindowButton role="maximise" label={t('bureau.maximise')} />
                <WindowButton role="close" label={t('bureau.close')} />
              </TitleBar>
              <div className="min-h-0 flex-1 bg-[var(--bureau-fenetre)]">
                <ConversationPreview s={sample.answered} cwd={sample.cwd} />
              </div>
            </div>
          </div>
        </SettingsSection>

        {/* The project's window (langage.md, « Jarvis OS », slice 3), on a sample read as a real list: its header band
            — the icon, the name, the facts, « T'attend » once —, its column with one entry chosen, its missions in one
            list, a row in each of the five states, the done ones folded. */}
        <SettingsSection title={t('system.project')}>
          <p className="mb-3 max-w-[70ch] text-note text-[var(--bureau-encre-douce)]">{t('system.projectLead')}</p>
          <div className="bureau-fenetre flex h-[470px] w-[760px] flex-col overflow-hidden">
            <TitleBar title={sampleProj.name}>
              <WindowButton role="close" label={t('bureau.close')} />
              <WindowButton role="minimise" label={t('bureau.minimise')} />
              <WindowButton role="maximise" label={t('bureau.maximise')} />
            </TitleBar>
            <div className="flex min-h-0 flex-1 flex-col bg-[var(--bureau-fenetre)]">
              <ProjectFrame
                icon={<ProjectIcon project="/Users/theo/Sites/basta" name={sampleProj.name} size={20} />}
                name={sampleProj.name}
                facts={[sampleProj.branch, t('projectWindow.count', { count: sampleProj.missions.filter((m) => m.status !== 'done').length }), t('projects.issues', { count: 4 })]}
                waiting
                entry={entry}
                onEntry={setEntry}
                open={sampleProj.missions.filter((m) => m.status !== 'done').length}
              >
                {entry === 'missions' ? (
                  <MissionsPane missions={sampleProj.missions} projectName={sampleProj.name} onOpen={() => undefined} onStart={() => undefined} />
                ) : (
                  <p className="px-4 py-3 text-note text-[var(--bureau-encre-douce)]">{t(`projectWindow.lead.${entry}`)}</p>
                )}
              </ProjectFrame>
            </div>
          </div>
        </SettingsSection>

        {/* The installer (langage.md, « Jarvis OS », slice 4), on a sample: the title and « étape 3 / 8 » in its band, the
            steps in the column — two done, the current one lit, the one where a question waits with its amber dot —, the
            reading page with its facts, what Jarvis understood, its live line and the rows of what it reads, the footer. */}
        <SettingsSection title={t('system.installer')}>
          <p className="mb-3 max-w-[70ch] text-note text-[var(--bureau-encre-douce)]">{t('system.installerLead')}</p>
          <div className="bureau-fenetre flex h-[600px] w-[880px] flex-col overflow-hidden">
            <TitleBar title={`${t('bureau.app.setup')} - ${t('system.setupSample.name')}`}>
              <WindowButton role="minimise" label={t('bureau.minimise')} />
              <WindowButton role="maximise" label={t('bureau.maximise')} />
              <WindowButton role="close" label={t('bureau.close')} />
            </TitleBar>
            <InstallerFrame
              title={setup.title}
              steps={setup.steps}
              heading={t('assistant.step.reading')}
              lead={t('assistant.reading.sub', { name: t('system.setupSample.name') })}
              hint={t('assistant.hint.reading')}
              buttons={<InstallerButtons onClose={() => undefined} closeLabel={t('common.close')} onBack={() => undefined} onNext={() => undefined} />}
            >
              <FactRows rows={setup.facts} />
              <section className="flex max-w-[70ch] flex-col gap-1">
                <PageTitle>{t('assistant.step.understood')}</PageTitle>
                <Prose text={setup.understood} className="text-ui text-[var(--bureau-encre-douce)]" />
              </section>
              <section className="flex flex-col gap-1">
                <NowLine s={setup.reading} since={setup.since} cwd={setup.cwd} className="mx-0 max-w-none px-0 pt-0 pb-0" />
                <ToolRows items={setup.reading.items} cwd={setup.cwd} />
              </section>
            </InstallerFrame>
          </div>
        </SettingsSection>

        {/* The mission's window (langage.md, « Jarvis OS », 2026-10-25), on a sample read as a real one: its head, its
            tickets as lists — one in each state, one open beside —, an excerpt of the journal, the files changed, the
            releases, the plan; then a ticket's own head. */}
        <SettingsSection title={t('system.mission')}>
          <p className="mb-3 max-w-[70ch] text-note text-[var(--bureau-encre-douce)]">{t('system.missionLead')}</p>
          <div className="bureau-fenetre flex w-[760px] flex-col overflow-hidden">
            <TitleBar title={`${mission.mission.title} - Basta`}>
              <WindowButton role="minimise" label={t('bureau.minimise')} />
              <WindowButton role="maximise" label={t('bureau.maximise')} />
              <WindowButton role="close" label={t('bureau.close')} />
            </TitleBar>
            <div className="flex flex-col bg-[var(--bureau-fenetre)]">
              <MissionHeader mission={mission.mission} asking={false} diff={{ plus: 124, minus: 9 }} onStopAll={() => undefined} />
              <nav className="bureau-onglets-texte flex h-8 shrink-0 items-stretch gap-1 px-2" role="tablist">
                {(['tickets', 'feed', 'files', 'releases', 'note'] as const).map((v) => (
                  <span key={v} role="tab" aria-selected={v === 'tickets'} className="bureau-onglet-texte flex items-center px-2 text-ui">
                    {t(`bureau.tab.${v}`)}
                  </span>
                ))}
              </nav>
              <TicketList mission={mission.mission} ctx={mission.ctx} now={Date.now()} onOpen={() => undefined} selected="t2" />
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
              {/* A ticket's own head (TicketSheet): its title, its facts, its steps, and once what it waits for. */}
              <header className="flex flex-col gap-1 border-y border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-4 pt-2.5 pb-2">
                <h2 className="truncate text-lecture font-medium text-[var(--texte-fort)]">{mission.mission.tickets[2].title}</h2>
                <Facts items={['BAS-3', 'Feature', mission.mission.tickets[2].branch]} />
                <StepsLine ticket={mission.mission.tickets[2]} />
                <span className="flex min-w-0 items-baseline gap-2 font-mono text-note">
                  <span className="shrink-0 text-etat-attention-texte">{t('mission.state.waiting')} · {t('mission.wait.test')}</span>
                  <span className="min-w-0 truncate text-[var(--bureau-encre-douce)]">{mission.mission.tickets[2].wait_text}</span>
                </span>
              </header>
            </div>
          </div>
        </SettingsSection>

        <SettingsSection title={t('system.console')}>
          <div className="bureau-console max-w-[620px] rounded-[var(--bureau-r-controle)] px-3 py-2.5 font-mono text-[12px]">
            <div><span className="text-[var(--bureau-console-temps)]">22:04:12</span> <span className="text-[var(--bureau-console-cerveau)]">cerveau</span> {t('system.consoleLine1')}</div>
            <div><span className="text-[var(--bureau-console-temps)]">22:04:15</span> <span className="text-[var(--bureau-console-code)]">code</span> npm test</div>
            <div><span className="text-[var(--bureau-console-temps)]">22:04:21</span> <span className="text-[var(--bureau-console-code)]">code</span> <span className="text-[var(--bureau-console-echec)]">{t('system.consoleFail')}</span></div>
          </div>
        </SettingsSection>

        <SettingsSection title={t('system.sticky')}>
          <div className="flex flex-wrap gap-4">
            <div className="bureau-postit w-[210px] px-3 pt-3 pb-4 text-[13px]" style={{ fontFamily: 'var(--bureau-manuscrit)' }}>
              {t('system.stickyText')}
            </div>
          </div>
        </SettingsSection>

        {/* The pieces of the era that stay (docs/design/references-xp.md): the error box, the progress bar in blocks,
            known and running, the usage breakdown. */}
        <SettingsSection title={t('system.xp')}>
          <div className="flex flex-wrap items-end gap-8">
            {/* XP's error box (components/bureau/errorDialog.tsx), opened on demand: it is modal. */}
            <Button variant="outline" size="sm" className="h-7 gap-1.5 text-[12px]" onClick={() => setError(true)}>
              <Og name="cross-circle" size={14} />
              {t('system.showError')}
            </Button>
            <ErrorDialog open={error} title={t('app.readFailed')} line={t('app.readFailedLine')} detail="ENOENT: no such file or directory, scandir '~/Sites/projets'" onRetry={() => undefined} onClose={() => setError(false)} />
            {/* The player in the bar (TaskbarPlayer.tsx). */}
            <span className="bureau-taches flex h-10 w-[360px] items-center justify-end px-2">
              <TaskbarPlayerView track={t('system.sampleTrack')} artist={t('system.sampleArtist')} playing onCommand={() => undefined} onOpen={() => undefined} />
              <span className="bureau-zone flex h-full items-center px-1.5 font-mono text-note text-[var(--bureau-encre-douce)]">12:48</span>
            </span>
            <span className="flex w-[260px] flex-col gap-2">
              <Progress variant="xp" value={62} />
              <Progress variant="xp" value={null} />
            </span>
            <span className="w-[400px] overflow-hidden rounded-[var(--bureau-r-carte)] border border-[var(--bureau-bord-xp)] bg-[var(--bureau-ombrage)]">
              <UsageBreakdown
                main={127_000}
                usage={{
                  total: 398_000,
                  main: { input: 0, cache: 0, cacheRead: 2_100_000, output: 0 },
                  subagents: { input: 0, cache: 0, cacheRead: 1_700_000, output: 0 },
                  subagentCount: 7,
                  agents: [
                    { role: 'investigator', description: 'Audit supervision et reprise', tokens: 69_000 },
                    { role: 'investigator', description: 'Audit manifests k8s prod', tokens: 53_000 },
                    { role: 'investigator', description: 'Audit Terraform Scaleway', tokens: 53_000 },
                    { role: 'researcher', description: 'Workers et files : capacité', tokens: 39_000 },
                    { role: 'researcher', description: 'ClickHouse : capacité et scaling', tokens: 34_000 },
                    { role: 'reviewer', description: 'État réel du cluster prod', tokens: 23_000 },
                  ],
                }}
              />
            </span>
          </div>
        </SettingsSection>

        <SettingsSection title={t('system.icons', { count: OG_NAMES.length })}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-1">
            {OG_NAMES.map((n) => (
              <span key={n} className="flex items-center gap-2 rounded-[var(--bureau-r-item)] px-1.5 py-1 text-[11.5px] text-[var(--bureau-encre-douce)] hover:bg-[var(--bureau-survol)]">
                <Og name={n} />
                {n}
              </span>
            ))}
          </div>
          <p className="mt-2 text-[11.5px] text-[var(--bureau-encre-pale)]">{t('system.iconsCredit')}</p>
        </SettingsSection>
      </div>
    </div>
  )
}
