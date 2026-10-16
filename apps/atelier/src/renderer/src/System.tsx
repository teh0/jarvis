import { useState } from 'react'
import { MessagesSquare, Plus } from '@/components/design/icons'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Card } from '@/components/ui/card'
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

        <Section title={t('system.frame')}>
          <p className="max-w-[72ch] text-ui text-muted-foreground">{t('system.frameLead')}</p>
          <div className="dark overflow-hidden rounded-md border">
            <Board />
          </div>
          <div className="light overflow-hidden rounded-md border">
            <Board />
          </div>
        </Section>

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
          <Pair label={t('system.shadeLeds')}>
            <div className="relative h-56 overflow-hidden border bg-white dark:bg-black">
              <Shade activity={seeds} busy={busy} waiting={waiting} motif="leds" strength={3} clearCentre={false} />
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
            <Card className="gap-1 px-4 py-3.5">
              <span className="text-note text-muted-foreground">Délai médian</span>
              <span className="font-display text-[24px] leading-8 font-medium tabular-nums tracking-tight">2 h 46</span>
              <span className="text-note text-muted-foreground">de la demande à la prod</span>
            </Card>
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

/**
 * The window as a dashboard (Theo, 2026-10-16: the frame must break with « l'UI d'avant »), a mockup
 * to judge before the real frame changes: the window cut by a grid of hairlines with small crosses
 * where they meet, as on a technical drawing; a numbered navigation in Martian Mono; each panel's
 * title set in its own line, its figure at the end of it, like a drawing's title block; readings in
 * the corners, as a HUD's coordinates; the work in the middle, clear.
 */
function Board(): React.JSX.Element {
  const nav = ['Accueil', 'Discussion', 'Tickets', 'Livraisons', 'Projets', 'Budget']
  const line = 'border-foreground/[0.12]'
  return (
    <div className="relative grid h-[560px] grid-cols-[196px_minmax(0,1fr)_260px] grid-rows-[40px_minmax(0,1fr)_30px] bg-background font-sans text-foreground">
      {/* The crosses where the lines meet. */}
      {[
        ['196px', '40px'],
        ['calc(100% - 260px)', '40px'],
        ['196px', 'calc(100% - 30px)'],
        ['calc(100% - 260px)', 'calc(100% - 30px)'],
      ].map(([x, y]) => (
        <span key={`${x}${y}`} aria-hidden className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 font-mono text-[11px] leading-none text-foreground/40" style={{ left: x, top: y }}>
          +
        </span>
      ))}
      {/* Top: readings in the corners. */}
      <div className={cn('flex items-center border-r border-b px-4 font-display text-micro tracking-tight text-muted-foreground', line)}>JARVIS · 0.1</div>
      <div className={cn('flex items-center gap-6 border-b px-5 font-display text-micro tracking-tight text-muted-foreground', line)}>
        <span>
          basta <span className="text-foreground">/ choix de fruit préféré</span>
        </span>
        <span className="flex-1" />
        <span className="flex items-center gap-2 border-b border-foreground/20 pb-0.5 font-sans text-note">
          Aller à un ticket, une commande… <span className="font-mono text-micro">⌘K</span>
        </span>
      </div>
      <div className={cn('flex items-center justify-between border-b border-l px-4 font-display text-micro tracking-tight text-muted-foreground', line)}>
        <span>16.10 · 15:42</span>
        <span>1 017 Mo</span>
      </div>
      {/* Left: the numbered navigation. */}
      <nav className={cn('flex flex-col gap-0.5 border-r py-4', line)}>
        {nav.map((n, k) => (
          <span key={n} className={cn('flex h-7 items-center gap-3 px-4 text-ui', k === 1 ? 'text-foreground' : 'text-muted-foreground')}>
            <span className={cn('h-px w-3', k === 1 ? 'bg-foreground' : 'bg-transparent')} />
            <span className="font-display text-micro tracking-tight text-muted-foreground">{String(k + 1).padStart(2, '0')}</span>
            {n}
          </span>
        ))}
        <span className="mt-5 flex items-center gap-2 px-4 font-display text-micro tracking-tight text-muted-foreground">
          Discussions <span className={cn('h-px flex-1 bg-foreground/[0.12]')} /> 3
        </span>
        {['Choix de fruit préféré', 'Nouvelle discussion', 'Catalogue recettes'].map((d, k) => (
          <span key={d} className={cn('truncate px-4 py-1 pl-10 text-ui', k === 0 ? 'text-foreground' : 'text-muted-foreground')}>
            {d}
          </span>
        ))}
      </nav>
      {/* Middle: the work, clear. */}
      <main className="flex min-w-0 flex-col">
        <div className="flex h-9 shrink-0 items-end gap-6 px-6 text-ui">
          <span className="border-b border-foreground pb-1.5 text-foreground">Session</span>
          <span className="pb-1.5 text-muted-foreground">Modifs</span>
          <Plus className="mb-2 size-3.5 text-muted-foreground" />
        </div>
        <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col justify-end gap-4 px-6 pb-6">
          <p className="max-w-[80%] text-[19px] leading-[1.45]">Ça marche. Je reste dispo : fais-moi signe quand tu veux qu'on attaque quelque chose sur basta.</p>
          <p className="max-w-[70%] self-end text-[17px] text-foreground/65">on regarde le board ?</p>
          <div className="flex items-end gap-4 border-b border-foreground/15 pb-2">
            <span className="mb-[0.5em] size-2.5 bg-foreground/70" />
            <span className="flex-1 text-[17px] text-muted-foreground/60">Écris à Jarvis…</span>
            <span className="mb-0.5 font-display text-note text-foreground">Envoyer ↵</span>
          </div>
        </div>
      </main>
      {/* Right: panels, each titled in its own line. */}
      <aside className={cn('flex flex-col gap-6 border-l px-4 py-4', line)}>
        {[
          ['Ce qui t\'attend', '0', ['Rien ne t\'attend.']],
          ['En cours', '1', ['BAS-5 · Section recettes similaires']],
          ['Livraisons', '4', ['Livraison du 15 octobre', 'Livraison du 14 octobre']],
        ].map(([title, n, rows]) => (
          <section key={title as string} className="flex flex-col gap-1.5">
            <span className="flex items-center gap-2 font-display text-micro tracking-tight text-muted-foreground">
              {title as string} <span className="h-px flex-1 bg-foreground/[0.12]" /> {n as string}
            </span>
            {(rows as string[]).map((r) => (
              <span key={r} className="truncate text-ui text-foreground/85">
                {r}
              </span>
            ))}
          </section>
        ))}
      </aside>
      {/* Bottom: the status bar. */}
      <div className={cn('col-span-3 flex items-center gap-5 border-t px-4 font-display text-micro tracking-tight text-muted-foreground', line)}>
        <span className="text-foreground/80">Claude</span>
        <span className="flex items-center gap-2">
          session <Progress value={13} className="w-14" /> 13 %
        </span>
        <span className="flex items-center gap-2">
          semaine <Progress value={45} className="w-14" /> 45 %
        </span>
        <span className="flex-1" />
        <span>0 session</span>
        <span>17f62cd</span>
      </div>
    </div>
  )
}
