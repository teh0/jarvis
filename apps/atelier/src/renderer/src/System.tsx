import { useState } from 'react'
import { MessagesSquare, Plus } from '@/components/design/icons'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { STATES, StateLabel, type StateName } from '@/components/design/state'
import LivingField from './LivingField'
import Shade from './Shade'
import SceneAsk from './SceneAsk'
import { Words } from './ChatThread'

/**
 * Jarvis's design system, in Jarvis itself while it is being built (Theo, 2026-10-16: « il faut qu'on
 * pose un design système », « comme si on designait une interface de jeu vidéo »). Every piece of the
 * language shown live, with the app's own styles, fonts and animations, light and dark side by side:
 * the foundations, the living things, the components. The rules are written in
 * docs/design/langage.md; this page shows them. A new piece of the language comes here first.
 */
export default function System(): React.JSX.Element {
  // The living things' controls, shared by both themes.
  const [busy, setBusy] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [seeds, setSeeds] = useState(0)
  const [replay, setReplay] = useState(0)
  return (
    <div className="h-full overflow-y-auto bg-surface-travail">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-14 px-8 pt-10 pb-20">
        <header className="flex flex-col gap-2">
          <h1 className="font-display text-[26px] leading-9 font-medium tracking-tight">{t('system.title')}</h1>
          <p className="max-w-[72ch] text-[15px] text-muted-foreground">{t('system.lead')}</p>
          <ul className="mt-2 flex flex-col gap-1 text-ui text-muted-foreground">
            {(['hud', 'living', 'glass', 'words'] as const).map((k) => (
              <li key={k} className="flex gap-3">
                <span className="mt-[7px] size-1.5 shrink-0 bg-foreground/60" />
                {t(`system.principles.${k}`)}
              </li>
            ))}
          </ul>
        </header>

        <Section title={t('system.foundations')}>
          <Pair label={t('system.surfaces')}>
            <div className="grid grid-cols-4 gap-2">
              {(['cadre', 'panneau', 'travail', 'elevee'] as const).map((k) => (
                <div key={k} className="flex flex-col gap-1.5">
                  <span className={cn('h-14 border', `bg-surface-${k}`)} />
                  <span className="font-mono text-micro text-muted-foreground">--surface-{k}</span>
                </div>
              ))}
            </div>
          </Pair>
          <Pair label={t('system.states')}>
            <div className="grid grid-cols-3 gap-x-4 gap-y-2">
              {(Object.keys(STATES) as StateName[]).map((k) => (
                <StateLabel key={k} state={k} large />
              ))}
            </div>
          </Pair>
          <Pair label={t('system.type')}>
            <div className="flex flex-col gap-3">
              <span className="font-display text-[26px] leading-9 font-medium tracking-tight">Bon après-midi · 2 h 46</span>
              <span className="text-[22px] leading-[1.45]">{t('system.sampleSaid')}</span>
              <span className="text-page font-semibold">{t('system.samplePage')}</span>
              <span className="text-lecture">{t('system.sampleRead')}</span>
              <span className="text-ui">{t('system.sampleUi')}</span>
              <span className="text-note text-muted-foreground">{t('system.sampleNote')}</span>
              <span className="font-mono text-note">BAS-4 · 17f62cd · 42 %</span>
            </div>
          </Pair>
        </Section>

        <Section
          title={t('system.living')}
          tools={
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setSeeds((n) => n + 1)}>
                {t('system.seed')}
              </Button>
              <Button variant={busy ? 'default' : 'outline'} size="sm" onClick={() => setBusy(!busy)}>
                {t('system.busy')}
              </Button>
              <Button variant={waiting ? 'default' : 'outline'} size="sm" onClick={() => setWaiting(!waiting)}>
                {t('system.waiting')}
              </Button>
            </div>
          }
        >
          <Pair label={t('system.tissue')}>
            <div className="relative h-56 overflow-hidden border">
              <LivingField activity={seeds} busy={busy} waiting={waiting} phase={-1} ink />
            </div>
          </Pair>
          {/* Shown brighter than in the discussion (×3), to be judged in a small box. */}
          <Pair label={t('system.shade')}>
            <div className="relative h-56 overflow-hidden border bg-white dark:bg-black">
              <Shade activity={seeds} busy={busy} waiting={waiting} strength={3} clearCentre={false} />
            </div>
          </Pair>
          <Pair label={t('system.shadeBars')}>
            <div className="relative h-56 overflow-hidden border bg-white dark:bg-black">
              <Shade activity={seeds} busy={busy} waiting={waiting} motif="bars" strength={3} clearCentre={false} />
            </div>
          </Pair>
          <Pair label={t('system.cell')}>
            <div className="flex items-center gap-3">
              <span className="size-[14px] bg-foreground/[0.05]" />
              <span className="size-[14px] bg-foreground/30" />
              <span className="anim-case-vit size-[14px] bg-foreground/50" />
              <span className="size-[14px] bg-foreground/90" />
              <span className="text-note text-muted-foreground">{t('system.cellHint')}</span>
            </div>
          </Pair>
          <Pair
            label={t('system.wordsLabel')}
            tools={
              <button type="button" onClick={() => setReplay((n) => n + 1)} className="text-note text-muted-foreground hover:text-foreground">
                {t('system.replay')}
              </button>
            }
          >
            <Words key={replay} text={t('system.sampleWords')} size={22} reveal="stagger" ctx={{ cwd: '', links: {}, chatKey: '', project: '' }} />
          </Pair>
        </Section>

        <Section title={t('system.components')}>
          <Pair label={t('system.buttons')}>
            {/* Over the tissue: the glass shows what lives beneath. */}
            <div className="relative overflow-hidden border p-6">
              <LivingField activity={seeds} busy={busy} waiting={waiting} phase={-1} ink />
              <div className="relative flex flex-wrap gap-2">
                <Button className="gap-2">
                  <Plus className="size-4" />
                  {t('system.primary')}
                </Button>
                <Button variant="outline" className="gap-2">
                  <MessagesSquare className="size-4" />
                  {t('system.glass')}
                </Button>
                <Button variant="ghost">{t('system.ghost')}</Button>
                <Button variant="destructive">{t('system.destructive')}</Button>
              </div>
            </div>
          </Pair>
          <Pair label={t('system.gauge')}>
            <div className="flex flex-col gap-3">
              <Progress value={42} size="md" className="w-40" />
              <Progress value={78} tone="attention" size="md" className="w-40" />
              <Progress value={94} tone="danger" size="md" className="w-40" />
              <Progress value={60} tone="success" />
            </div>
          </Pair>
          <Pair label={t('system.card')}>
            <div className="flex flex-col gap-1 rounded-md border border-black/[0.07] bg-black/[0.015] px-4 py-3.5 backdrop-blur-md dark:border-white/[0.07] dark:bg-white/[0.025]">
              <span className="text-note text-muted-foreground">Délai médian</span>
              <span className="font-display text-[24px] leading-8 font-medium tabular-nums tracking-tight">2 h 46</span>
              <span className="text-note text-muted-foreground">de la demande à la prod</span>
            </div>
          </Pair>
          <Pair label={t('system.question')}>
            <SceneAsk
              q={{
                header: 'Fruit préféré',
                question: 'Quel fruit préfères-tu ?',
                options: [
                  { label: 'Mangue', description: 'Sucrée et parfumée. Coût : pas toujours de saison.', recommended: true },
                  { label: 'Pomme', description: 'Se garde longtemps. Coût : un peu classique.' },
                  { label: 'Fraise', description: "Le goût de l'été. Coût : se conserve mal." },
                ],
              }}
              position={1}
              total={1}
              onAnswer={() => undefined}
              onSkip={() => undefined}
            />
          </Pair>
        </Section>
      </div>
    </div>
  )
}

/** A part of the system: its title, then its pieces. */
function Section({ title, tools, children }: { title: string; tools?: React.ReactNode; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center gap-4 border-b pb-3">
        <h2 className="font-display text-[15px] tracking-tight">{title}</h2>
        <span className="flex-1" />
        {tools}
      </div>
      {children}
    </section>
  )
}

/** One piece, light and dark side by side: the same thing in each, whatever the app's theme. */
function Pair({ label, tools, children }: { label: string; tools?: React.ReactNode; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <span className="text-ui font-medium">{label}</span>
        {tools}
      </div>
      <div className="grid grid-cols-2 overflow-hidden rounded-md border">
        <div className="light bg-background p-6 text-foreground">{children}</div>
        <div className="dark bg-background p-6 text-foreground">{children}</div>
      </div>
    </div>
  )
}
