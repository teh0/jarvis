import { useEffect, useState } from 'react'
import { Cpu, FolderGit2, House, ListTodo, MessagesSquare, Moon, Plus, Rocket, Search, SquareTerminal, Wallet } from '@/components/design/icons'
import { cn } from 'cn'
import { Frame } from '@/components/design/frame'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Card } from '@/components/ui/card'
import { STATES, StateIcon, StateLabel, type StateName } from '@/components/design/state'
import LivingField from './LivingField'
import Shade, { chooseMotif, useMotif, type Motif } from './Shade'
import SceneAsk from './SceneAsk'
import { Words } from './ChatThread'
import { JarvisMark } from '@/components/design/jarvisMark'
import StackLogo from './StackLogo'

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

        <Section title={t('system.interview')}>
          <p className="max-w-[72ch] text-ui text-muted-foreground">{t('system.interviewLead')}</p>
          <div className="dark overflow-hidden rounded-md border">
            <InterviewMockup />
          </div>
        </Section>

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
          <Pair label={t('system.shade')} tools={<UseInChat motif="cells" />}>
            <div className="relative h-56 overflow-hidden border bg-white dark:bg-black">
              <Shade activity={seeds} busy={busy} waiting={waiting} strength={3} clearCentre={false} />
            </div>
          </Pair>
          <Pair label={t('system.shadeLeds')} tools={<UseInChat motif="leds" />}>
            <div className="relative h-56 overflow-hidden border bg-white dark:bg-black">
              <Shade activity={seeds} busy={busy} waiting={waiting} motif="leds" strength={3} clearCentre={false} />
            </div>
          </Pair>
          <Pair label={t('system.shadeBars')} tools={<UseInChat motif="bars" />}>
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
          <Pair label={t('system.frame')}>
            <div className="grid grid-cols-2 gap-6 p-2">
              <Frame className="flex flex-col gap-2">
                <span className="text-[18px] font-medium">{t('system.frameTitle')}</span>
                <span className="text-ui text-muted-foreground">{t('system.frameText')}</span>
              </Frame>
              <Frame thinking className="flex flex-col gap-2">
                <span className="text-[18px] font-medium">{t('system.frameThinking')}</span>
                <span className="text-ui text-muted-foreground">{t('system.frameText')}</span>
              </Frame>
            </div>
          </Pair>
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
 * The window's frame, in between (Theo, 2026-10-16: the dashboard was « trop dans le minimalisme. Pas
 * un icon, pas un logo. Les champs ne sont pas cadrés »; he kept « les petits croisements avec le + »):
 * a mockup to judge before the real frame changes. Glass panels floating on the background with air
 * between them, each titled in its own frame line with its icon, small crosses at their corners like
 * registration marks; the rail with its icons, names and project logos, the current one framed; the
 * fields framed, their name in their frame; Jarvis's logo and the project's at the top; the status bar.
 */
function Board(): React.JSX.Element {
  const nav: [typeof House, string][] = [
    [House, 'Accueil'],
    [MessagesSquare, 'Discussion'],
    [ListTodo, 'Tickets'],
    [Rocket, 'Livraisons'],
    [FolderGit2, 'Projets'],
    [Wallet, 'Budget'],
  ]
  return (
    <div className="grid h-[600px] grid-cols-[220px_minmax(0,1fr)_260px] grid-rows-[40px_minmax(0,1fr)_28px] gap-x-2.5 gap-y-2 bg-surface-cadre p-2.5 text-foreground">
      {/* Top: Jarvis, the project, the page; the search framed. */}
      <div className="col-span-3 flex items-center gap-3 px-1">
        <JarvisMark size={18} />
        <span className="font-display text-note tracking-tight">Jarvis</span>
        <span className="text-foreground/25">/</span>
        <ProjectBadge letter="b" />
        <span className="text-ui">basta</span>
        <span className="text-foreground/25">/</span>
        <span className="text-ui text-muted-foreground">Choix de fruit préféré</span>
        <span className="flex-1" />
        <Field label="Aller à" className="w-80">
          <Search className="size-3.5 text-muted-foreground" />
          <span className="flex-1 text-note text-muted-foreground">un ticket, une commande…</span>
          <span className="font-mono text-micro text-muted-foreground">⌘K</span>
        </Field>
        <span className="flex-1" />
        <Moon className="size-4 text-muted-foreground" />
      </div>
      {/* Left: the rail, with its icons and the projects' logos. */}
      <div className="flex min-h-0 flex-col gap-4">
        <Panel icon={House} title="Jarvis">
          <div className="flex flex-col gap-0.5">
            {nav.map(([Icon, n], k) => (
              <span
                key={n}
                className={cn(
                  'flex h-8 items-center gap-2.5 rounded-md border px-2.5 text-ui',
                  k === 1 ? 'border-foreground/20 bg-foreground/[0.04] text-foreground' : 'border-transparent text-muted-foreground',
                )}
              >
                <Icon className="size-4" />
                {n}
              </span>
            ))}
          </div>
        </Panel>
        <Panel icon={MessagesSquare} title="Discussions" count="3">
          <div className="flex flex-col gap-0.5">
            {['Choix de fruit préféré', 'Nouvelle discussion', 'Catalogue recettes'].map((d, k) => (
              <span key={d} className={cn('flex h-7 items-center gap-2 px-1 text-ui', k === 0 ? 'text-foreground' : 'text-muted-foreground')}>
                <ProjectBadge letter="b" />
                <span className="truncate">{d}</span>
              </span>
            ))}
          </div>
        </Panel>
      </div>
      {/* Middle: the work, in its panel; tabs framed; the message box framed. */}
      <Panel icon={MessagesSquare} title="Discussion" count="basta" className="min-h-0" fill>
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-1 self-start rounded-md border border-foreground/15 p-0.5 text-ui">
            <span className="rounded-[4px] bg-foreground/[0.08] px-2.5 py-0.5 text-foreground">Session</span>
            <span className="px-2.5 py-0.5 text-muted-foreground">Modifs</span>
          </div>
          <div className="mx-auto flex w-full max-w-[600px] flex-1 flex-col justify-end gap-4 pt-4">
            <p className="max-w-[80%] text-[19px] leading-[1.45]">Ça marche. Je reste dispo : fais-moi signe quand tu veux qu'on attaque quelque chose sur basta.</p>
            <p className="max-w-[70%] self-end text-[17px] text-foreground/65">on regarde le board ?</p>
            <Field label="Écrire à Jarvis" className="py-2.5">
              <span className="flex-1 text-[17px] text-muted-foreground/60">Écris à Jarvis…</span>
              <span className="rounded-md bg-foreground px-2.5 py-1 font-display text-note text-background">Envoyer ↵</span>
            </Field>
          </div>
        </div>
      </Panel>
      {/* Right: the context, with icons. */}
      <Panel icon={ListTodo} title="Contexte">
        <div className="flex flex-col gap-2.5 text-ui">
          <span className="flex items-center gap-2.5">
            <ProjectBadge letter="b" /> basta
          </span>
          <span className="flex items-center gap-2.5 text-muted-foreground">
            <FolderGit2 className="size-4" /> main · propre
          </span>
          <span className="flex items-center gap-2.5">
            <StateIcon state="todo" size={14} /> BAS-4 · à faire
          </span>
          <span className="flex items-center gap-2.5 text-muted-foreground">
            <SquareTerminal className="size-4" /> 1 session
          </span>
        </div>
      </Panel>
      {/* Bottom: the status bar. */}
      <div className="col-span-3 flex items-center gap-5 px-1 text-note text-muted-foreground">
        <span className="text-foreground/80">Claude</span>
        <span className="flex items-center gap-2">
          Session <Progress value={13} className="w-14" /> <span className="font-mono">13 %</span>
        </span>
        <span className="flex items-center gap-2">
          Semaine <Progress value={45} className="w-14" /> <span className="font-mono">45 %</span>
        </span>
        <span className="flex-1" />
        <span className="flex items-center gap-1.5">
          <Cpu className="size-3.5" /> 963 Mo
        </span>
        <span className="font-mono">0.1.0 · 17f62cd</span>
      </div>
    </div>
  )
}

/** A glass panel, titled in its own top line with its icon, small crosses at its four corners. */
function Panel({
  icon: Icon,
  title,
  count,
  className,
  fill = false,
  children,
}: {
  icon: typeof House
  title: string
  count?: string
  className?: string
  fill?: boolean
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <fieldset className={cn('relative min-w-0 rounded-md border border-black/[0.09] bg-black/[0.015] px-3 pt-1 pb-3 dark:border-white/[0.09] dark:bg-white/[0.02]', fill && 'flex flex-col', className)}>
      <legend className="flex items-center gap-1.5 px-1.5 font-display text-micro tracking-tight text-muted-foreground">
        <Icon className="size-3.5" />
        {title}
        {count && <span className="text-foreground/40">· {count}</span>}
      </legend>
      {[
        '-top-[7px] -left-[5px]',
        '-top-[7px] -right-[5px]',
        '-bottom-[7px] -left-[5px]',
        '-bottom-[7px] -right-[5px]',
      ].map((at) => (
        <span key={at} aria-hidden className={cn('pointer-events-none absolute font-mono text-[11px] leading-none text-foreground/35', at)}>
          +
        </span>
      ))}
      <div className={cn(fill && 'min-h-0 flex-1')}>{children}</div>
    </fieldset>
  )
}

/** A framed field, its name set in its frame. */
function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <fieldset className={cn('flex items-center gap-2.5 rounded-md border border-foreground/15 bg-foreground/[0.03] px-3 pb-1.5', className)}>
      <legend className="px-1 font-display text-micro tracking-tight text-muted-foreground">{label}</legend>
      {children}
    </fieldset>
  )
}

/** A project's logo, as the sidebar shows it: a small square of its colour with its letter. */
function ProjectBadge({ letter }: { letter: string }): React.JSX.Element {
  return <span className="flex size-4 shrink-0 items-center justify-center rounded-[4px] bg-violet-600 font-display text-[9px] text-white">{letter}</span>
}

/** Puts a motif in the discussion, to judge it there, with Jarvis at work. */
function UseInChat({ motif }: { motif: Motif }): React.JSX.Element {
  const current = useMotif()
  return current === motif ? (
    <span className="text-note text-muted-foreground">{t('system.inChat')}</span>
  ) : (
    <button type="button" onClick={() => chooseMotif(motif)} className="text-note text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
      {t('system.useInChat')}
    </button>
  )
}

/** The mockup's interview: a made-up project, five questions, each with its answer, its summary line and its figure. */
const INTERVIEW: { chapter: number; q: string; a: string; sum: string; figure: string; choices?: { stack: string; name: string; why: string; recommended?: boolean }[] }[] = [
  { chapter: 0, q: 'En une phrase, que fait ce projet, et pour qui ?', a: 'Une app qui aide les familles à cuisiner en batch le dimanche.', sum: 'Le batch cooking du dimanche, pour les familles', figure: '🍳' },
  { chapter: 1, q: "Qui l'utilise, au quotidien ?", a: 'Les parents qui préparent les repas de la semaine.', sum: 'Les parents, une famille par compte', figure: '👨‍👩‍👧' },
  { chapter: 1, q: 'Quels sont les écrans qui comptent ?', a: 'Le planning de la semaine, les recettes, la liste de courses.', sum: 'Planning · Recettes · Courses', figure: '📱' },
  { chapter: 2, q: 'Une règle à ne jamais enfreindre ?', a: "Une recette ne s'affiche qu'avec ses quantités pour quatre.", sum: 'Quantités pour 4, toujours', figure: '⚖️' },
  {
    chapter: 3,
    q: "Pour l'app mobile, on part sur quoi ?",
    a: 'Flutter',
    sum: 'App en Flutter',
    figure: 'Flutter',
    choices: [
      { stack: 'flutter', name: 'Flutter', why: 'Une seule base pour iOS et Android, le studio la connaît.', recommended: true },
      { stack: 'react', name: 'React Native', why: "Proche du web, si l'équipe vient de React." },
      { stack: 'swift', name: 'Natif', why: 'Swift et Kotlin : le plus fin, mais deux apps à tenir.' },
    ],
  },
]
const CHAPTERS = ["L'idée", 'Le métier', 'Les règles', 'La technique', 'Faire tourner', 'Livrer', 'Prêt']

/**
 * The setup's interview, rethought (Theo, 2026-10-16: « en termes de disposition, on a moyen de faire
 * un truc beaucoup plus créatif »; no overall plan — « je préfère afficher un aperçu du résumé de chaque
 * phase »), a mockup that plays by itself before the real tunnel changes: on the left, the interview as
 * a conversation — Jarvis asks, word by word, your answers on the right, a question with choices shown
 * right there (cards with logos), no window over it; on the right, the summary of each phase — the
 * current one open, line by line, the ones done folded; below, the chapters as a game's level map;
 * behind, the living terrain gathering into a figure tied to each question (the AI's emoji).
 */
function InterviewMockup(): React.JSX.Element {
  const [run, setRun] = useState(0)
  // The moment: 2 per question (asked, then answered).
  const [beat, setBeat] = useState(0)
  useEffect(() => {
    setBeat(0)
    const timer = setInterval(() => setBeat((b) => (b >= INTERVIEW.length * 2 ? b : b + 1)), 3000)
    return () => clearInterval(timer)
  }, [run])
  const asked = Math.min(INTERVIEW.length, Math.floor(beat / 2) + 1)
  const answered = Math.floor(beat / 2) + (beat % 2)
  const current = INTERVIEW[asked - 1]
  const waitingAnswer = answered < asked
  const chapter = answered >= INTERVIEW.length ? 4 : current.chapter
  const motif = useMotif()
  const ctx = { cwd: '', links: {}, chatKey: '', project: '' }
  // The phase shown on the right: the current one, unless a phase done is picked in the map below.
  const [picked, setPicked] = useState<number | null>(null)
  useEffect(() => setPicked(null), [run, chapter])
  const shownPhase = picked ?? chapter
  const lines = INTERVIEW.filter((x, i) => x.chapter === shownPhase && i < answered)
  return (
    <div className="relative grid h-[680px] grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_72px] bg-black text-foreground">
      <Shade activity={answered} busy={waitingAnswer} waiting={false} motif={motif} clearCentre={false} figure={waitingAnswer ? current.figure : ''} depth />
      {/* Left: the interview as a conversation; a question with choices answered right here. */}
      <div className="relative flex min-h-0 flex-col justify-end gap-4 overflow-hidden px-10 pb-6">
        {INTERVIEW.slice(0, asked).map((x, k) => {
          const last = k === asked - 1
          return (
            <div key={`${run}:${k}`} className={cn('flex flex-col gap-3', !last && 'opacity-45')}>
              <div className="max-w-[86%]">
                <Words text={x.q} size={last ? 20 : 16} reveal={last ? 'stagger' : 'none'} ctx={ctx} />
              </div>
              {k < answered && <p className="anim-arrive max-w-[75%] self-end text-[16px] leading-snug text-foreground/65">{x.a}</p>}
            </div>
          )
        })}
        {waitingAnswer && current.choices ? (
          <div className="anim-arrive grid grid-cols-3 gap-2.5">
            {current.choices.map((c, k) => (
              <div
                key={c.name}
                className={cn(
                  'flex flex-col gap-2 rounded-lg border px-3.5 py-3 backdrop-blur-md',
                  c.recommended ? 'border-white/[0.3] bg-white/[0.06]' : 'border-white/[0.1] bg-white/[0.025]',
                )}
              >
                <span className="flex items-center gap-2">
                  <StackLogo stack={c.stack} size={20} />
                  <span className="text-ui font-medium">{c.name}</span>
                  <span className="flex-1" />
                  <span className="font-mono text-micro text-muted-foreground">{k + 1}</span>
                </span>
                <span className="text-note leading-snug text-muted-foreground">{c.why}</span>
                {c.recommended && <span className="font-display text-micro tracking-tight text-muted-foreground">recommandé</span>}
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-2 flex items-center gap-3 rounded-lg border border-white/[0.12] bg-white/[0.035] px-4 py-3 backdrop-blur-md">
            <span className="flex-1 text-[15px] text-muted-foreground/60">{answered < INTERVIEW.length ? 'Ta réponse…' : 'La mise en place continue.'}</span>
            <span className="rounded-md bg-foreground px-2.5 py-1 font-display text-note text-background">Retenir ↵</span>
          </div>
        )}
      </div>
      {/* Right: one phase's summary — the current one, or the one picked below. The phases' list is
          the map below, not repeated here (Theo: « pas fan que l'info des phases soit dupliquée »). */}
      <div className="relative flex min-h-0 flex-col gap-3 overflow-hidden border-l border-white/[0.06] px-7 py-6">
        <span className="font-display text-micro tracking-tight text-muted-foreground">{shownPhase === chapter ? 'Cette phase' : 'Phase terminée'}</span>
        <span key={`${run}:${shownPhase}`} className="anim-arrive text-[20px] font-medium">
          {CHAPTERS[shownPhase]}
        </span>
        {lines.length === 0 ? (
          <span className="text-ui text-muted-foreground">Rien de décidé encore.</span>
        ) : (
          lines.map((x) => (
            <span key={x.q} className="anim-arrive flex gap-2.5 text-[15px] leading-snug text-foreground/85">
              <span className="mt-[8px] size-1 shrink-0 bg-foreground/50" />
              {x.sum}
            </span>
          ))
        )}
      </div>
      {/* Below: the chapters as a level map. */}
      <div className="relative col-span-2 flex items-center border-t border-white/[0.06] px-8">
        {CHAPTERS.map((c, k) => (
          <div key={c} className="flex flex-1 items-center gap-2.5">
            <button
              type="button"
              disabled={k > chapter}
              onClick={() => setPicked(k === chapter ? null : k)}
              className={cn('flex items-center gap-2.5 rounded-md px-1.5 py-1', k <= chapter && 'hover:bg-white/[0.05]', shownPhase === k && 'bg-white/[0.07]')}
            >
              <StateIcon state={k < chapter ? 'done' : k === chapter ? 'active' : 'pending'} size={14} muted={k > chapter} />
              <span className={cn('whitespace-nowrap text-ui', k === chapter ? 'text-foreground' : k < chapter ? 'text-foreground/70' : 'text-muted-foreground/60')}>{c}</span>
            </button>
            {k < CHAPTERS.length - 1 && <span className={cn('mx-2 h-px flex-1', k < chapter ? 'bg-foreground/40' : 'bg-white/[0.08]')} />}
          </div>
        ))}
        <button type="button" onClick={() => setRun((n) => n + 1)} className="ml-4 shrink-0 text-note text-muted-foreground hover:text-foreground">
          {t('system.replay')}
        </button>
      </div>
    </div>
  )
}
