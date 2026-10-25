import { useState } from 'react'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { STATES, StateLabel, type StateName } from '@/components/design/state'
import { SettingsRow, SettingsSection, RowGroup, Segments } from '@/components/design/settings'
import { MissionPicture, type Statut } from '@/components/bureau/missionPicture'
import { Og, OG_NAMES } from '@/components/bureau/og'
import { TitleMark } from '@/components/bureau/window'
import { Balloon } from '@/components/bureau/balloon'
import { ErrorDialog } from '@/components/bureau/errorDialog'
import { TrashIcon } from './Trash'
import { TaskbarPlayerView } from './TaskbarPlayer'
import { Progress } from '@/components/ui/progress'
import { UsageBreakdown } from './SessionUsage'
import { JarvisWorking } from './ChatThread'

/**
 * Jarvis's design system, in Jarvis itself (langage.md, « Le bureau », direction of 2026-10-23): every piece of the
 * bureau shown live, with the app's own styles — the window, the buttons, the tabs, the states, the pictures, the
 * icons, the conversation's pieces, the console, the sticky note. The rules are written in docs/design/langage.md;
 * this page shows them. A new piece of the language comes here first.
 */
export default function System(): React.JSX.Element {
  const [tab, setTab] = useState('a')
  const [seg, setSeg] = useState<'a' | 'b' | 'c'>('b')
  const [error, setError] = useState(false)
  const statuts: Statut[] = ['disponible', 'actif', 'attention', 'danger', 'termine']
  return (
    <div className="flex flex-col">
      <header className="border-b flex items-center gap-3 px-4 py-3">
        <MissionPicture logo statut="disponible" size={48} />
        <span className="flex flex-col">
          <b className="text-page font-semibold">{t('system.title')}</b>
          <span className="text-note text-muted-foreground">{t('system.lead')}</span>
        </span>
      </header>
      <div className="flex flex-col gap-6 px-5 py-5">
        <SettingsSection title={t('system.window')}>
          <div className="bureau-fenetre flex w-[420px] flex-col overflow-hidden">
            <div className="border-b bg-surface-panneau flex h-7 items-center gap-2 pr-1.5 pl-2.5">
              <TitleMark />
              <span className="flex-1 text-note font-semibold">{t('system.windowTitle')}</span>
              <span className="flex gap-0.5">
                <span className="bureau-ctl grid h-[18px] w-6 place-items-center text-micro">–</span>
                <span className="bureau-ctl grid h-[18px] w-6 place-items-center text-micro">□</span>
                <span className="bureau-ctl bureau-ctl-fermer grid h-[18px] w-6 place-items-center text-micro">×</span>
              </span>
            </div>
            <div className="border-b bg-surface-panneau flex h-8 items-center gap-0.5 px-1.5">
              <button type="button" aria-pressed className="text-muted-foreground hover:bg-accent/60 hover:text-foreground flex h-6 items-center gap-1.5 px-2 text-note">
                <Og name="ticket" /> Tickets
              </button>
              <button type="button" className="text-muted-foreground hover:bg-accent/60 hover:text-foreground flex h-6 items-center gap-1.5 px-2 text-note">
                <Og name="terminal" /> Flux
              </button>
            </div>
            <div className="bg-surface-travail px-3 py-4 text-ui">{t('system.windowBody')}</div>
            <div className="bureau-statut flex h-[22px] items-center px-3 text-micro text-muted-foreground">{t('system.windowStatus')}</div>
          </div>
        </SettingsSection>

        <SettingsSection title={t('system.buttons')}>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" className="h-7">{t('system.main')}</Button>
            <Button variant="outline" size="sm" className="h-7 text-note">{t('system.gel')}</Button>
            <Button variant="destructive" size="sm" className="h-7">{t('system.destroy')}</Button>
            <Button variant="outline" size="sm" className="h-7 gap-1.5 text-note"><Og name="tick" size={14} />{t('round.send')}</Button>
            <button type="button" className="text-muted-foreground hover:bg-accent/60 hover:text-foreground flex h-6 items-center gap-1.5 px-2 text-note"><Og name="bell" />Wizz</button>
            <button type="button" className="text-muted-foreground hover:bg-accent/60 hover:text-foreground disabled:opacity-40 grid size-7 place-items-center text-ui">←</button>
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
              <span key={s} className="flex flex-col items-center gap-1 text-micro text-muted-foreground">
                <MissionPicture statut={s} cells={['livre', 'livre', 'actif', 'attention', 'avenir', 'avenir']} size={48} />
                {t(`messenger.statut.${s}`)}
              </span>
            ))}
          </div>
        </SettingsSection>

        <SettingsSection title={t('system.conversation')}>
          <div className="flex max-w-[620px] flex-col gap-3">
            <div className="border bg-surface-panneau/50 flex flex-col overflow-hidden">
              <span className="border-b flex h-8 items-center gap-2 px-3 text-note font-semibold"><Og name="balloon" />{t('round.asks')}</span>
              <div className="bg-surface-travail px-4 py-3 text-lecture font-semibold">{t('system.question')}</div>
            </div>
            <div className="border bg-surface-panneau/50 flex items-center gap-2.5 px-2.5 py-1.5 text-note text-muted-foreground">
              <Og name="user" size={20} />
              <span><b className="font-semibold text-foreground">Code LAR-6</b> <i>— {t('system.agentNow')}</i></span>
            </div>
            <div className="flex items-start gap-2 text-note text-muted-foreground">
              <Og name="brain" size={14} className="mt-[2px]" />
              <span><b className="font-semibold text-foreground">{t('chatView.remembered')}</b> {t('system.memory')}</span>
            </div>
            <div className="flex items-center gap-1.5 text-note text-muted-foreground">
              <span className="bureau-plus">+</span>
              <Og name="documents-stack" size={14} />
              {t('system.fold')}
            </div>
          </div>
        </SettingsSection>

        <SettingsSection title={t('system.console')}>
          <div className="bg-surface-cadre max-w-[620px] rounded-none px-3 py-2.5 font-mono text-note">
            <div><span className="text-[var(--bg-surface-cadre-temps)]">22:04:12</span> <span className="text-[var(--bg-surface-cadre-cerveau)]">cerveau</span> {t('system.consoleLine1')}</div>
            <div><span className="text-[var(--bg-surface-cadre-temps)]">22:04:15</span> <span className="text-[var(--bg-surface-cadre-code)]">code</span> npm test</div>
            <div><span className="text-[var(--bg-surface-cadre-temps)]">22:04:21</span> <span className="text-[var(--bg-surface-cadre-code)]">code</span> <span className="text-[var(--bg-surface-cadre-echec)]">{t('system.consoleFail')}</span></div>
          </div>
        </SettingsSection>

        <SettingsSection title={t('system.sticky')}>
          <div className="flex flex-wrap gap-4">
            <div className="border border-etat-attention/30 bg-etat-attention-fond/50 w-[210px] px-3 pt-3 pb-4 text-ui" style={{ fontFamily: 'var(--bureau-manuscrit)' }}>
              {t('system.stickyText')}
            </div>
          </div>
        </SettingsSection>

        {/* XP's pieces (docs/design/references-xp.md): the trash empty and full, the balloon over the notification area,
            the progress bar in green blocks, known and running. */}
        <SettingsSection title={t('system.xp')}>
          <div className="flex flex-wrap items-end gap-8">
            <span className="bureau-icone grid w-[88px] justify-items-center gap-1 rounded-none bg-[var(--bureau-fond-uni)] px-1 py-1.5 text-center">
              <TrashIcon full={false} />
              <span className="text-note">{t('trash.name')}</span>
            </span>
            <span className="bureau-icone grid w-[88px] justify-items-center gap-1 rounded-none bg-[var(--bureau-fond-uni)] px-1 py-1.5 text-center">
              <TrashIcon full />
              <span className="text-note">{t('trash.name')}</span>
            </span>
            <Balloon icon={<Og name="bin-full" size={16} />} title={t('bureau.trashBalloon')} onOpen={() => undefined} onClose={() => undefined}>
              {t('bureau.trashBalloonLine', { count: 3, size: '10,8 Go' })}
            </Balloon>
            {/* Windows Update's: a new Jarvis is ready (App.tsx). */}
            <Balloon icon={<Og name="shield--exclamation" size={16} />} title={t('app.updateTitle')} onOpen={() => undefined} onClose={() => undefined}>
              {t('app.updateLine', { version: 'v0.2.0' })} {t('app.updateBalloon')}
            </Balloon>
            {/* XP's error box (components/bureau/errorDialog.tsx), opened on demand: it is modal. */}
            <Button variant="outline" size="sm" className="h-7 gap-1.5 text-note" onClick={() => setError(true)}>
              <Og name="cross-circle" size={14} />
              {t('system.showError')}
            </Button>
            <ErrorDialog open={error} title={t('app.readFailed')} line={t('app.readFailedLine')} detail="ENOENT: no such file or directory, scandir '~/Sites/projets'" onRetry={() => undefined} onClose={() => setError(false)} />
            {/* Windows Media Player's mini mode, docked in the taskbar (TaskbarPlayer.tsx). */}
            <span className="bureau-taches flex h-[34px] w-[360px] items-center justify-end">
              <TaskbarPlayerView track={t('system.sampleTrack')} artist={t('system.sampleArtist')} playing onCommand={() => undefined} onOpen={() => undefined} />
              <span className="bureau-zone flex h-full items-center px-3 text-note">12:48</span>
            </span>
            <span className="flex w-[260px] flex-col gap-2">
              <Progress variant="xp" value={62} />
              <Progress variant="xp" value={null} />
              <JarvisWorking />
            </span>
            <span className="w-[400px] overflow-hidden rounded-none border border-border bg-surface-panneau">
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
              <span key={n} className="flex items-center gap-2 rounded-none px-1.5 py-1 text-micro text-muted-foreground hover:bg-accent/60">
                <Og name={n} />
                {n}
              </span>
            ))}
          </div>
          <p className="mt-2 text-micro text-muted-foreground">{t('system.iconsCredit')}</p>
        </SettingsSection>
      </div>
    </div>
  )
}
