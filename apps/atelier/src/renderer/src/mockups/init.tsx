import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { cn } from 'cn'
import { ArrowRight, Check, FileText, Folder, Sparkles } from 'lucide-react'
import { siFigma } from 'simple-icons'
import { Theme } from '@/components/theme'
import { Button } from '@/components/ui/button'
import { StateLabel } from '@/components/design/state'
import { AskView } from '../AskView'
import StackLogo from '../StackLogo'
import './mockup.css'

/**
 * Mockup — the new project init (Theo, 2026-10-14), on the Basta case.
 * Everything on the right is what the session declares (a `project_sketch`, free text like
 * `release_progress`): Jarvis only draws it. Three moments: ?m=start | stack | done.
 */

type ChapterState = 'done' | 'active' | 'pending'
type Sketch = {
  chapters: { name: string; state: ChapterState; note?: string }[]
  product?: { name: string; pitch: string; for: string; source?: string }
  stakes: { label: string; leads: string; settled?: string }[]
  parts: { name: string; role: string; stacks: string[]; state: 'settled' | 'open' }[]
  tree: { path: string; note?: string; fresh?: boolean }[]
  todo: string[]
}

const CHAPTERS = ['Produit', 'Mots du métier', 'Règles', 'Technique', 'Faire tourner', 'Livrer', 'Outils', 'Créer']
const chaptersAt = (active: number, notes: Record<number, string> = {}): Sketch['chapters'] =>
  CHAPTERS.map((name, i) => ({ name, state: i < active ? 'done' : i === active ? 'active' : 'pending', note: notes[i] }))

const PRODUCT = {
  name: 'Basta',
  pitch: 'Le batch cooking du dimanche : une session, ses recettes, la liste de courses qui va avec.',
  for: 'Des familles qui cuisinent une fois pour la semaine',
  source: 'Figma · 38 écrans',
}

const SKETCHES: Record<string, Sketch> = {
  start: {
    chapters: chaptersAt(0),
    product: PRODUCT,
    stakes: [
      { label: 'Compte', leads: 'Écrans « Continuer avec Apple / Google » et un e-mail' },
      { label: 'Abonnement premium', leads: 'Un paywall après 3 sessions' },
      { label: 'Liste de courses en magasin', leads: 'Cochée sans réseau ?' },
      { label: 'Rappels', leads: '« C’est l’heure de lancer ta session »' },
      { label: 'Recettes saisies par l’équipe', leads: 'Pas d’écran d’édition dans l’app' },
    ],
    parts: [],
    tree: [],
    todo: [],
  },
  stack: {
    chapters: chaptersAt(3, { 0: '5 enjeux', 1: '14 mots', 2: '6 règles' }),
    product: PRODUCT,
    stakes: [
      { label: 'Compte', leads: 'Apple, Google et e-mail', settled: 'Apple + Google + e-mail' },
      { label: 'Abonnement premium', leads: 'Achats intégrés', settled: 'RevenueCat' },
      { label: 'Liste de courses en magasin', leads: 'Hors ligne', settled: 'Hors ligne, synchro au retour' },
      { label: 'Rappels', leads: 'Notifications', settled: 'Push, le dimanche' },
      { label: 'Recettes saisies par l’équipe', leads: 'Un back-office', settled: 'Back-office web' },
    ],
    parts: [
      { name: 'App mobile', role: 'iOS et Android', stacks: [], state: 'open' },
      { name: 'Données et fonctions', role: 'Comptes, recettes, abonnements', stacks: ['Supabase'], state: 'settled' },
      { name: 'Back-office', role: 'L’équipe saisit les recettes', stacks: [], state: 'open' },
    ],
    tree: [
      { path: 'basta/' },
      { path: '  app/', note: 'à décider' },
      { path: '  backend/supabase/', note: 'migrations, Edge Functions', fresh: true },
      { path: '  bo/', note: 'à décider' },
      { path: '  .jarvis/product.md', note: '5 enjeux' },
      { path: '  .jarvis/glossary.md', note: '14 mots' },
      { path: '  .jarvis/guardrails.md', note: '6 règles' },
    ],
    todo: ['Le prix de l’abonnement', 'Qui valide une recette avant publication'],
  },
  done: {
    chapters: chaptersAt(8, { 0: '5 enjeux', 1: '14 mots', 2: '6 règles', 3: '3 parties', 4: '3 commandes', 5: '3 chemins', 6: 'Figma, Sentry', 7: '41 fichiers' }),
    product: PRODUCT,
    stakes: [
      { label: 'Compte', leads: '', settled: 'Apple + Google + e-mail' },
      { label: 'Abonnement premium', leads: '', settled: 'RevenueCat' },
      { label: 'Liste de courses en magasin', leads: '', settled: 'Hors ligne, synchro au retour' },
      { label: 'Rappels', leads: '', settled: 'Push, le dimanche' },
      { label: 'Recettes saisies par l’équipe', leads: '', settled: 'Back-office web' },
    ],
    parts: [
      { name: 'App mobile', role: 'iOS et Android', stacks: ['Flutter', 'Firebase'], state: 'settled' },
      { name: 'Données et fonctions', role: 'Comptes, recettes, abonnements', stacks: ['Supabase'], state: 'settled' },
      { name: 'Back-office', role: 'L’équipe saisit les recettes', stacks: ['Next.js', 'TypeScript'], state: 'settled' },
    ],
    tree: [
      { path: 'basta/' },
      { path: '  app/', note: 'Flutter, lancée sur simulateur' },
      { path: '  backend/supabase/', note: '1re migration' },
      { path: '  bo/', note: 'Next.js, connexion équipe' },
      { path: '  .jarvis/jarvis.yaml', note: '3 parties, 3 commandes' },
      { path: '  .jarvis/product.md' },
      { path: '  .jarvis/glossary.md' },
      { path: '  .jarvis/architecture.md', note: 'recette du studio' },
      { path: '  .jarvis/release.md', note: 'Codemagic, Vercel' },
      { path: '  .jarvis/guardrails.md' },
      { path: '  CLAUDE.md' },
    ],
    todo: ['Le prix de l’abonnement', 'Qui valide une recette avant publication', 'Le compte Apple Developer du client'],
  },
}

// ── The chat ──────────────────────────────────────────────────────────────

function Dot({ state }: { state: 'active' | 'done' | 'waitingOnYou' }): React.JSX.Element {
  return (
    <span
      aria-hidden
      className={cn(
        'absolute top-[7px] left-[1px] size-[9px] rounded-full',
        state === 'active' && 'bg-etat-actif shadow-[0_0_0_3px_color-mix(in_oklab,var(--etat-actif)_25%,transparent)]',
        state === 'waitingOnYou' && 'bg-etat-attention shadow-[0_0_0_3px_color-mix(in_oklab,var(--etat-attention)_25%,transparent)]',
        state === 'done' && 'bg-etat-succes',
      )}
    />
  )
}

function Jarvis({ state = 'done', children, work }: { state?: 'active' | 'done' | 'waitingOnYou'; children: React.ReactNode; work?: React.ReactNode }): React.JSX.Element {
  return (
    <div className="relative min-w-0 pl-5">
      <Dot state={state} />
      <div className="max-w-[72ch] text-lecture leading-[1.65] text-foreground [&_strong]:font-semibold [&>p+p]:mt-2">{children}</div>
      {work && <div className="mt-2 flex flex-col gap-1.5 pl-5 text-note text-muted-foreground">{work}</div>}
    </div>
  )
}

function You({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <div className="ml-16 self-end rounded-lg border bg-card px-3.5 py-2.5 text-lecture">{children}</div>
}

const Figma = ({ className }: { className?: string }): React.JSX.Element => (
  <svg viewBox="0 0 24 24" className={className} aria-label="Figma">
    <path d={siFigma.path} fill="currentColor" />
  </svg>
)

function Tool({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }): React.JSX.Element {
  return (
    <span className="flex items-center gap-2">
      <Icon className="size-3.5" />
      {children}
    </span>
  )
}

/** A chapter closing in the thread: a quiet line, the map on the right takes the rest. */
function ChapterDone({ name, note }: { name: string; note: string }): React.JSX.Element {
  return (
    <div className="flex items-center gap-2 py-1 text-note text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      <Check className="size-3.5 text-etat-succes" />
      <span className="font-medium text-foreground/80">{name}</span>
      <span>· {note}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}

/**
 * The stack choice: the same question as any other (AskView's words, why, cost, the recommended
 * one marked) — an option that names stacks shows their logos, and the options turn into cards.
 */
function StackChoice(): React.JSX.Element {
  const options = [
    {
      name: 'Flutter',
      stacks: ['Flutter'],
      why: 'La recette du studio : un code pour iOS et Android, le hors ligne bien outillé.',
      cost: 'Rien de neuf à apprendre ; Dart pour qui reprend le code.',
      recommended: true,
    },
    {
      name: 'Expo',
      stacks: ['Expo', 'React Native'],
      why: 'Du TypeScript partout, le même langage que le back-office.',
      cost: 'Pas de recette au studio : les conventions sont à écrire.',
    },
    {
      name: 'Natif',
      stacks: ['iOS', 'Android'],
      why: 'Le meilleur rendu sur chaque téléphone.',
      cost: 'Deux apps à écrire et à tenir : le double du temps.',
    },
  ]
  const [chosen, setChosen] = useState('Flutter')
  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-1.5">
        <span className="flex items-center gap-2 text-note text-muted-foreground">
          <StateLabel state="waitingOnYou" />
          <span aria-hidden>·</span>
          <span>App mobile</span>
          <span className="font-mono tabular-nums">1/2</span>
        </span>
        <h2 className="text-[17px] leading-[24px] font-semibold">L’app mobile, on l’écrit avec quoi ?</h2>
        <p className="text-ui text-muted-foreground">La liste de courses doit marcher sans réseau, et les achats intégrés passent par RevenueCat : les trois savent faire.</p>
      </div>
      <div role="radiogroup" className="grid grid-cols-3 gap-2.5">
        {options.map((o, k) => {
          const picked = chosen === o.name
          return (
            <button
              key={o.name}
              type="button"
              role="radio"
              aria-checked={picked}
              onClick={() => setChosen(o.name)}
              className={cn(
                'group relative flex min-w-0 flex-col gap-2.5 rounded-lg border p-3.5 text-left transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5',
                picked ? 'border-foreground/70 bg-accent ring-1 ring-foreground/40' : 'hover:border-foreground/30 hover:bg-accent/40',
              )}
            >
              <span className="flex items-center justify-between">
                <span className="flex items-center -space-x-1.5">
                  {o.stacks.map((s) => (
                    <span key={s} className="flex size-10 items-center justify-center rounded-lg border bg-background shadow-sm">
                      <StackLogo stack={s} size={22} />
                    </span>
                  ))}
                </span>
                <span className="font-mono text-micro text-muted-foreground">{k + 1}</span>
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="text-ui font-semibold">{o.name}</span>
                {o.recommended && (
                  <span className="rounded-full bg-etat-succes/15 px-2 py-0.5 text-micro font-medium text-etat-succes-texte">Recommandé</span>
                )}
              </span>
              <span className="text-note leading-[18px] text-muted-foreground">{o.why}</span>
              <span className="mt-auto border-t pt-2 text-note leading-[18px] text-foreground/80">
                <span className="text-muted-foreground">Coût · </span>
                {o.cost}
              </span>
            </button>
          )
        })}
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm">
          Répondre <span className="ml-1 font-mono text-micro opacity-70">⌘↵</span>
        </Button>
        <Button size="sm" variant="ghost">
          Répondre autrement
        </Button>
        <Button size="sm" variant="ghost">
          Je ne sais pas
        </Button>
        <span className="ml-auto text-note text-muted-foreground">Ensuite : le back-office</span>
      </div>
    </div>
  )
}

function ThreadStart(): React.JSX.Element {
  return (
    <>
      <Jarvis>
        <p>Le dossier est vide : on crée <strong>Basta</strong> ensemble. Je vais te poser pas mal de questions, chacune avec ce que je recommande. Ce que tu ne sais pas, je le note « à compléter ».</p>
        <p>D’abord : <strong>il y a une maquette Figma ?</strong> C’est le plus rapide pour que je comprenne le produit.</p>
      </Jarvis>
      <You>Oui https://figma.com/design/k2Rb…/Basta-V2</You>
      <Jarvis
        state="waitingOnYou"
        work={
          <>
            <Tool icon={Figma}>Parcourt la maquette · 38 écrans, 6 parcours</Tool>
          </>
        }
      >
        <p>
          Un produit de <strong>batch cooking</strong> : on lance une session le dimanche, l’app enchaîne les recettes et sort la liste de courses. J’y vois <strong>cinq enjeux</strong> qui vont décider de la technique — ils sont à droite.
        </p>
        <p>Je commence par le premier.</p>
      </Jarvis>
      <div className="rounded-xl border bg-card p-4 shadow-sm">
        <AskView
          q={{
            header: 'Compte',
            question: 'Comment se connecte-t-on à Basta ?',
            lead: 'La maquette montre « Continuer avec Apple », « Continuer avec Google » et un champ e-mail.',
            options: [
              {
                label: 'Apple, Google et e-mail',
                recommended: true,
                why: 'Ce que montre la maquette ; Apple est obligatoire sur iPhone dès qu’on propose Google.',
                cost: 'Trois fournisseurs à régler côté Supabase, une demi-journée.',
              },
              { label: 'E-mail seul', why: 'Le plus simple à lancer.', cost: 'Plus de friction à l’inscription, la maquette est à revoir.' },
              { label: 'Apple et Google seuls', why: 'Une inscription en un geste.', cost: 'Personne sans compte Apple ou Google ne peut entrer.' },
            ],
          }}
          position={1}
          total={3}
          onAnswer={() => undefined}
          secondary={{ label: 'Je ne sais pas', run: () => undefined }}
          autoFocus={false}
        />
      </div>
    </>
  )
}

function ThreadStack(): React.JSX.Element {
  return (
    <>
      <ChapterDone name="Produit" note="5 enjeux tranchés" />
      <ChapterDone name="Mots du métier" note="14 mots" />
      <ChapterDone name="Règles" note="6 règles" />
      <Jarvis state="waitingOnYou">
        <p>
          On passe à la <strong>technique</strong>. Les données d’abord : comptes, recettes et abonnements tiennent bien dans <strong>Supabase</strong>, je l’ai posé à droite. Reste l’app et le back-office.
        </p>
      </Jarvis>
      <StackChoice />
    </>
  )
}

function ThreadDone(): React.JSX.Element {
  return (
    <>
      <ChapterDone name="Faire tourner" note="3 commandes vérifiées" />
      <ChapterDone name="Livrer" note="Codemagic, Vercel" />
      <ChapterDone name="Outils" note="Figma, Sentry" />
      <Jarvis
        work={
          <>
            <Tool icon={Folder}>Crée le dépôt et les trois parties · recette Flutter, Supabase, Next.js</Tool>
            <Tool icon={Check}>Lance chaque partie · l’app sur simulateur, le back-office sur :3000</Tool>
            <Tool icon={FileText}>Écrit .jarvis/ · produit, mots, règles, architecture, livraison</Tool>
          </>
        }
      >
        <p>
          <strong>Basta est prêt.</strong> Les trois parties tournent, la première migration est passée, et tout ce qu’on s’est dit est rangé dans <code>.jarvis/</code>.
        </p>
        <p>Trois points restent à compléter ; je les reposerai quand un ticket en aura besoin.</p>
      </Jarvis>
      <div className="anim-arrive flex items-center gap-4 rounded-xl border bg-card p-4 shadow-sm">
        <span className="flex size-10 items-center justify-center rounded-full bg-etat-succes/15">
          <Sparkles className="size-5 text-etat-succes-texte" />
        </span>
        <span className="flex flex-col">
          <span className="text-ui font-semibold">Prêt pour un premier ticket</span>
          <span className="text-note text-muted-foreground">8 chapitres · 41 fichiers · 52 questions, 3 à compléter</span>
        </span>
        <Button className="ml-auto" size="sm">
          Écrire le premier ticket <ArrowRight className="ml-1 size-3.5" />
        </Button>
      </div>
    </>
  )
}

// ── The map: what the session declares ────────────────────────────────────

function Chapters({ s }: { s: Sketch }): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-start border-b px-6 pt-3 pb-2.5">
      {s.chapters.map((c, i) => (
        <div key={c.name} className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'flex size-4 shrink-0 items-center justify-center rounded-full border',
                c.state === 'done' && 'border-etat-succes bg-etat-succes text-background',
                c.state === 'active' && 'border-etat-actif',
              )}
            >
              {c.state === 'done' && <Check className="size-2.5" strokeWidth={3} />}
              {c.state === 'active' && <span className="size-1.5 rounded-full bg-etat-actif" />}
            </span>
            {i < s.chapters.length - 1 && (
              <span className="relative h-px flex-1 overflow-hidden bg-border">
                {c.state === 'done' && <span className="absolute inset-0 bg-etat-succes/70" />}
                {c.state === 'active' && <span className="phase-en-cours absolute inset-y-0 left-0 w-1/3 bg-etat-actif" />}
              </span>
            )}
          </div>
          <span className={cn('truncate pr-2 text-ui font-medium', c.state === 'pending' && 'text-muted-foreground')}>{c.name}</span>
          <span className="truncate pr-2 text-note text-muted-foreground">{c.note || (c.state === 'active' ? 'en cours' : ' ')}</span>
        </div>
      ))}
    </div>
  )
}

function Section({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="flex items-baseline gap-2 text-note font-medium tracking-wide text-muted-foreground uppercase">
        {title}
        {aside && <span className="font-normal tracking-normal normal-case">· {aside}</span>}
      </h3>
      {children}
    </section>
  )
}

function ProjectMap({ s }: { s: Sketch }): React.JSX.Element {
  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      {s.product && (
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#f26b3a] text-[20px] font-bold text-white shadow-sm">B</span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[19px] leading-[24px] font-semibold">{s.product.name}</span>
            <span className="text-ui text-foreground/85">{s.product.pitch}</span>
            <span className="text-note text-muted-foreground">
              {s.product.for} · {s.product.source}
            </span>
          </span>
        </div>
      )}

      <Section title="Les enjeux" aside="ce qui décide de la technique">
        <div className="grid grid-cols-2 gap-2">
          {s.stakes.map((k) => (
            <div key={k.label} className={cn('flex flex-col gap-0.5 rounded-lg border px-3 py-2', k.settled ? 'bg-card' : 'border-dashed')}>
              <span className="flex items-center gap-1.5 text-ui font-medium">
                {k.settled ? <Check className="size-3.5 text-etat-succes" /> : <span className="size-1.5 rounded-full bg-etat-attention" />}
                {k.label}
              </span>
              <span className={cn('text-note', k.settled ? 'text-foreground/80' : 'text-muted-foreground')}>{k.settled ?? k.leads}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Les parties" aside={s.parts.length ? undefined : 'après les enjeux'}>
        {s.parts.length === 0 ? (
          <div className="flex h-24 items-center justify-center rounded-lg border border-dashed text-note text-muted-foreground">Elles apparaissent quand la technique se décide</div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {s.parts.map((p) => (
              <div key={p.name} className={cn('anim-arrive flex min-w-0 flex-col gap-2 rounded-lg border p-3', p.state === 'settled' ? 'bg-card shadow-sm' : 'border-dashed')}>
                <span className="flex h-8 items-center gap-1.5">
                  {p.stacks.length ? (
                    p.stacks.map((st) => (
                      <span key={st} className="flex size-8 items-center justify-center rounded-md border bg-background">
                        <StackLogo stack={st} size={18} />
                      </span>
                    ))
                  ) : (
                    <span className="flex size-8 items-center justify-center rounded-md border border-dashed font-mono text-muted-foreground">?</span>
                  )}
                </span>
                <span className="text-ui font-medium">{p.name}</span>
                <span className="text-note text-muted-foreground">{p.role}</span>
              </div>
            ))}
          </div>
        )}
      </Section>

      {s.tree.length > 0 && (
        <Section title="Le dépôt">
          <div className="rounded-lg border bg-card px-3 py-2.5 font-mono text-note leading-[22px]">
            {s.tree.map((l) => (
              <div key={l.path} className={cn('flex gap-3 whitespace-pre', l.fresh && 'anim-arrive -mx-1.5 rounded bg-etat-actif/10 px-1.5')}>
                <span>{l.path}</span>
                {l.note && <span className="truncate font-sans text-muted-foreground">{l.note}</span>}
              </div>
            ))}
          </div>
        </Section>
      )}

      {s.todo.length > 0 && (
        <Section title="À compléter" aside="personne ne sait encore">
          <ul className="flex flex-col gap-1">
            {s.todo.map((x) => (
              <li key={x} className="flex items-center gap-2 text-ui">
                <span className="size-1.5 rounded-full bg-muted-foreground/50" />
                {x}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  )
}

// ── The screen ────────────────────────────────────────────────────────────

function Mockup(): React.JSX.Element {
  const [m, setM] = useState(new URLSearchParams(location.search).get('m') ?? 'start')
  const s = SKETCHES[m] ?? SKETCHES.start
  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b px-6">
        <span className="text-page font-semibold">Nouveau projet</span>
        <span className="text-ui text-muted-foreground">~/Sites/les-ignobles/clients/basta</span>
        <span className="ml-auto flex rounded-md border p-0.5 text-note">
          {(['start', 'stack', 'done'] as const).map((k) => (
            <button key={k} onClick={() => setM(k)} className={cn('rounded px-2 py-0.5', m === k ? 'bg-accent font-medium' : 'text-muted-foreground')}>
              {{ start: '1 · Figma', stack: '2 · Stacks', done: '3 · Arrivée' }[k]}
            </button>
          ))}
        </span>
      </header>
      <Chapters s={s} />
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-[1.15] flex-col border-r">
          <div key={m} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-8 py-6">
            <div className="mt-auto flex flex-col gap-5">{m === 'start' ? <ThreadStart /> : m === 'stack' ? <ThreadStack /> : <ThreadDone />}</div>
          </div>
          <div className="shrink-0 px-8 pb-5">
            <div className="rounded-lg border bg-card px-3.5 py-3 text-lecture text-muted-foreground">Réponds, ou dis-moi ce qui manque…</div>
          </div>
        </div>
        <div key={`map-${m}`} className="min-w-0 flex-1 bg-surface-cadre">
          <ProjectMap s={s} />
        </div>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Theme>
      <Mockup />
    </Theme>
  </StrictMode>,
)
