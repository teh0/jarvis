/**
 * PROTOTYPE — throwaway. Creating a project from scratch, led by the AI
 * (.scratch/onboarding/issues/14, 15; research on
 * research/creation-menee-par-l-ia). The conversation on the left, the
 * project being built on the right. Everything is scripted; nothing is
 * created. Opened with ⌘⇧P.
 */
import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ChevronRight, CornerDownRight, FileText, Folder, FolderPlus, Square, Ticket, X } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { StateIcon, StateLabel } from '@/components/design/state'
import { Shortcut } from '@/components/design/misc'
import StackLogo from './StackLogo'

// ── The project being built ───────────────────────────────────────────────

/** Proposed by the AI, kept by Theo, created by Jarvis (with its proof). */
type RowState = 'proposed' | 'kept' | 'created' | 'writing' | 'removing'

type Row = {
  id: string
  label: string
  value: string
  mono?: boolean
  why?: string
  state: RowState
  logo?: string
  /** a nested row: a part's stack and architecture */
  child?: boolean
  proof?: string
}

type Section = { id: string; title: string; empty: string; rows: Row[] }

const EMPTY_SECTIONS: Section[] = [
  { id: 'project', title: 'Le projet', empty: 'Pas encore de nom', rows: [] },
  { id: 'parts', title: 'Les parties', empty: 'Pas encore de parties', rows: [] },
  { id: 'choices', title: 'Choix structurants', empty: 'Pas encore de choix', rows: [] },
  { id: 'tools', title: 'Workflows et MCP', empty: 'Pas encore proposés', rows: [] },
  { id: 'manifest', title: 'Le manifeste', empty: 'Écrit à la fin, depuis tout le reste', rows: [] },
]

// ── The conversation ──────────────────────────────────────────────────────

type Line =
  | { kind: 'theo'; text: string }
  | { kind: 'ai'; text: string }
  | { kind: 'activity'; text: string; target: string }
  | { kind: 'fact'; text: string }
  | { kind: 'question'; id: string }

type Question = {
  id: string
  header: string
  question: string
  options: { label: string; why: string }[]
}

const QUESTIONS: Record<string, Question> = {
  pay: {
    id: 'pay',
    header: 'Paiements',
    question: 'Comment les clients paient-ils leur abonnement ?',
    options: [
      { label: 'Stripe, sur la landing', why: 'Abonnements récurrents, Apple Pay et cartes ; pas de commission des stores sur un achat web.' },
      { label: 'Achats intégrés (RevenueCat)', why: 'Paiement dans l’app ; 15 à 30 % de commission Apple et Google.' },
      { label: 'Les deux', why: 'Plus de chemins à maintenir ; à garder pour plus tard.' },
    ],
  },
  coach: {
    id: 'coach',
    header: 'Back-office',
    question: 'Les coachs ont-ils besoin d’un back-office dès le départ ?',
    options: [
      { label: 'Pas maintenant', why: 'Les programmes se créent à la main au début ; une partie de moins à lancer.' },
      { label: 'Oui, une partie de plus', why: 'Un back-office Next.js, comme la landing.' },
    ],
  },
}

type Step =
  | { wait: number; line: Line }
  | { wait: number; set: Row; section: string }
  | { wait: number; ask: string }

const r = (p: Partial<Row> & Pick<Row, 'id' | 'label' | 'value'>): Row => ({ state: 'proposed', ...p })

const SCRIPT: Step[] = [
  { wait: 900, line: { kind: 'ai', text: 'Je lis ta description et je pose la base : un nom, puis les parties.' } },
  { wait: 900, set: r({ id: 'name', label: 'Nom', value: 'fitcoach', mono: true, why: 'Tiré de ta description ; le dossier et le dépôt le prendront.' }), section: 'project' },
  { wait: 300, line: { kind: 'activity', text: 'Nom → fitcoach', target: 'name' } },
  { wait: 700, set: r({ id: 'where', label: 'Emplacement', value: '~/Sites/les-ignobles/clients/fitcoach', mono: true }), section: 'project' },
  { wait: 600, set: r({ id: 'org', label: 'Dépôt', value: 'Les-Ignobles/fitcoach · privé', mono: true }), section: 'project' },
  { wait: 900, set: r({ id: 'landing', label: 'Landing', value: 'apps/landing', mono: true, why: 'Vendre l’abonnement ; référencée sur Google.' }), section: 'parts' },
  { wait: 500, set: r({ id: 'mobile', label: 'App mobile', value: 'apps/mobile', mono: true, why: 'Les clients suivent leurs programmes.' }), section: 'parts' },
  { wait: 500, set: r({ id: 'auth', label: 'Auth', value: 'services/auth', mono: true, why: 'Comptes et sessions, partagés par tout le reste.' }), section: 'parts' },
  { wait: 500, set: r({ id: 'payments', label: 'Paiements', value: 'services/payments', mono: true, why: 'À part : il doit pouvoir être déployé seul.' }), section: 'parts' },
  { wait: 500, set: r({ id: 'programs', label: 'Programmes', value: 'services/programs', mono: true, why: 'Les séances, la progression des clients.' }), section: 'parts' },
  { wait: 300, line: { kind: 'activity', text: 'Parties → 5 proposées', target: 'landing' } },
  { wait: 900, line: { kind: 'ai', text: 'Deux points changent la structure. Je te les pose avant d’aller plus loin.' } },
  { wait: 700, ask: 'pay' },
  { wait: 600, ask: 'coach' },
  { wait: 900, line: { kind: 'ai', text: 'Je propose les stacks et les architectures, avec les recettes du studio quand il y en a une.' } },
  { wait: 800, set: r({ id: 'landing.stack', child: true, label: 'Stack', value: 'Next.js', logo: 'Next.js', why: 'Rendu serveur pour le référencement ; déjà maîtrisé au studio.' }), section: 'parts' },
  { wait: 500, set: r({ id: 'landing.arch', child: true, label: 'Architecture', value: 'Recette « Landing Next.js »', why: 'App Router, une section par dossier.' }), section: 'parts' },
  { wait: 600, set: r({ id: 'mobile.stack', child: true, label: 'Stack', value: 'Flutter', logo: 'Flutter', why: 'iOS et Android en un seul code.' }), section: 'parts' },
  { wait: 500, set: r({ id: 'mobile.arch', child: true, label: 'Architecture', value: 'Recette « Clean Architecture »', why: 'domain, data, presentation ; l’état en Riverpod.' }), section: 'parts' },
  { wait: 600, set: r({ id: 'auth.stack', child: true, label: 'Stack', value: 'NestJS', logo: 'NestJS', why: 'Un même framework pour les trois services.' }), section: 'parts' },
  { wait: 400, set: r({ id: 'auth.arch', child: true, label: 'Architecture', value: 'Recette « Micro-service hexagonal »', why: 'Ports et adaptateurs ; le domaine testé sans base.' }), section: 'parts' },
  { wait: 400, set: r({ id: 'payments.stack', child: true, label: 'Stack', value: 'NestJS', logo: 'NestJS' }), section: 'parts' },
  { wait: 400, set: r({ id: 'payments.arch', child: true, label: 'Architecture', value: 'Recette « Micro-service hexagonal »' }), section: 'parts' },
  { wait: 400, set: r({ id: 'programs.stack', child: true, label: 'Stack', value: 'NestJS', logo: 'NestJS' }), section: 'parts' },
  { wait: 400, set: r({ id: 'programs.arch', child: true, label: 'Architecture', value: 'À concevoir', why: 'Pas de recette évidente : un premier ticket en discutera avec toi.' }), section: 'parts' },
  { wait: 300, line: { kind: 'activity', text: 'Stacks et architectures → 10 proposées', target: 'landing.stack' } },
  { wait: 800, set: r({ id: 'c1', label: 'Micro-services', value: 'pour le backend', why: 'Les paiements se déploient sans toucher au reste.' }), section: 'choices' },
  { wait: 500, set: r({ id: 'c2', label: 'Stripe', value: 'paiement sur la landing', why: 'Ta réponse : pas de commission des stores.' }), section: 'choices' },
  { wait: 500, set: r({ id: 'c3', label: 'Pas de back-office', value: 'au départ', why: 'Ta réponse : les programmes se créent à la main.' }), section: 'choices' },
  { wait: 700, set: r({ id: 'wf', label: 'Workflow', value: 'superpowers · par défaut' }), section: 'tools' },
  { wait: 400, set: r({ id: 'mcp1', label: 'MCP', value: 'stripe', mono: true, why: 'Lire les produits et les abonnements de test.' }), section: 'tools' },
  { wait: 400, set: r({ id: 'mcp2', label: 'MCP', value: 'dart', mono: true, why: 'Pour l’app Flutter.' }), section: 'tools' },
  { wait: 400, set: r({ id: 'mcp3', label: 'MCP', value: 'figma', mono: true, why: 'Les maquettes, quand elles existeront.' }), section: 'tools' },
  { wait: 700, set: r({ id: 'm1', label: 'Produit', value: 'à quoi sert fitcoach, pour qui', why: '6 lignes' }), section: 'manifest' },
  { wait: 300, set: r({ id: 'm2', label: 'Technique', value: 'stacks, librairies, commandes', why: '11 lignes' }), section: 'manifest' },
  { wait: 300, set: r({ id: 'm3', label: 'Structure', value: 'parties, architectures, conventions', why: '18 lignes' }), section: 'manifest' },
  { wait: 300, set: r({ id: 'm4', label: 'Choix structurants', value: 'les 3 choix ci-dessus', why: '3 lignes' }), section: 'manifest' },
  { wait: 300, line: { kind: 'activity', text: 'Manifeste → 4 parties écrites', target: 'm1' } },
  { wait: 700, line: { kind: 'ai', text: 'Tout est proposé. Corrige à droite ce que tu veux, ou dis-le-moi ici. Quand c’est bon : « Créer le projet ».' } },
]

/** What Jarvis will run, read from the parts and their stacks. */
function commandsOf(sections: Section[]): string[] {
  const parts = sections.find((x) => x.id === 'parts')?.rows ?? []
  const stackOf = (id: string): string | undefined => parts.find((r) => r.id === `${id}.stack`)?.value
  const scaffold = parts
    .filter((r) => !r.child && r.state !== 'removing')
    .map((p) => {
      const st = stackOf(p.id)
      if (st === 'Next.js') return `pnpm create next-app@16 ${p.value} --yes --skip-install --disable-git`
      if (st === 'Flutter') return `flutter create --empty --org com.lesignobles ${p.value}`
      if (st === 'NestJS') return `nest new ${p.value} --package-manager pnpm --skip-git`
      if (st === 'Firebase') return `firebase init functions (${p.value}) — après avoir créé le projet Firebase toi-même`
      return `mkdir ${p.value}`
    })
  return [
    'mkdir ~/Sites/les-ignobles/clients/fitcoach && git init',
    ...scaffold,
    'pnpm install',
    'écrire AGENTS.md (manifeste) · git commit -m "Squelette"',
    'gh repo create Les-Ignobles/fitcoach --private --source=. --push',
  ]
}

// ── The screen ────────────────────────────────────────────────────────────

export default function PrototypeCreation({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [lines, setLines] = useState<Line[]>([
    {
      kind: 'theo',
      text: 'Une app de coaching sportif : une landing pour vendre les abonnements, une app mobile pour les clients, et un backend pour l’auth, les paiements et les programmes.',
    },
  ])
  const [sections, setSections] = useState<Section[]>(EMPTY_SECTIONS)
  const [cursor, setCursor] = useState(0)
  const [waiting, setWaiting] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [flash, setFlash] = useState<string | null>(null)
  const [selected, setSelected] = useState('root')
  const [input, setInput] = useState('')
  const commands = commandsOf(sections)
  const [confirm, setConfirm] = useState(false)
  const [created, setCreated] = useState(-1)
  const [seconds, setSeconds] = useState(0)

  // The script: one step after another, stopped while a question waits.
  useEffect(() => {
    if (waiting || cursor >= SCRIPT.length) return
    const s = SCRIPT[cursor]
    const id = setTimeout(() => {
      if ('line' in s) setLines((l) => [...l, s.line])
      if ('set' in s) setRow(s.section, { ...s.set, state: 'writing' }, true)
      if ('ask' in s) {
        setLines((l) => [...l, { kind: 'question', id: s.ask }])
        setWaiting(s.ask)
      }
      setCursor((c) => c + 1)
    }, s.wait)
    return () => clearTimeout(id)
  }, [cursor, waiting])

  // A row being written turns « proposed » a moment later.
  useEffect(() => {
    const writing = sections.flatMap((s) => s.rows).filter((x) => x.state === 'writing')
    if (writing.length === 0) return
    const id = setTimeout(
      () => setSections((ss) => ss.map((s) => ({ ...s, rows: s.rows.map((x) => (x.state === 'writing' ? { ...x, state: 'proposed' } : x)) }))),
      450,
    )
    return () => clearTimeout(id)
  }, [sections])

  // The clock stops while Jarvis waits on Theo.
  const thinking = !waiting && cursor < SCRIPT.length
  useEffect(() => {
    if (!thinking && created < 0) return
    const id = setInterval(() => setSeconds((x) => x + 1), 1000)
    return () => clearInterval(id)
  }, [thinking, created])

  // Creating: one command after another, each row turns « created ».
  useEffect(() => {
    if (created < 0 || created >= commands.length) return
    const id = setTimeout(() => setCreated((c) => c + 1), 650)
    return () => clearTimeout(id)
  }, [created])
  useEffect(() => {
    if (created === commands.length)
      setSections((ss) =>
        ss.map((s) => ({
          ...s,
          rows: s.rows.map((x) => (s.id === 'parts' || s.id === 'project' || s.id === 'manifest' ? { ...x, state: 'created', proof: proofOf(x) } : x)),
        })),
      )
  }, [created])

  function setRow(section: string, row: Row, append: boolean): void {
    setSections((ss) =>
      ss.map((s) => {
        if (s.id !== section) return s
        const i = s.rows.findIndex((x) => x.id === row.id)
        if (i >= 0) return { ...s, rows: s.rows.map((x, j) => (j === i ? row : x)) }
        if (!append) return s
        // A part's stack and architecture go right under the part.
        const parent = row.id.includes('.') ? row.id.split('.')[0] : null
        if (parent) {
          const at = s.rows.reduce((last, x, j) => (x.id === parent || x.id.startsWith(`${parent}.`) ? j : last), -1)
          if (at >= 0) return { ...s, rows: [...s.rows.slice(0, at + 1), row, ...s.rows.slice(at + 1)] }
        }
        return { ...s, rows: [...s.rows, row] }
      }),
    )
  }

  const all = sections.flatMap((s) => s.rows)
  const kept = all.filter((x) => x.state === 'kept' || x.state === 'created').length
  const done = cursor >= SCRIPT.length && !waiting
  const missing = all.filter((x) => x.state === 'proposed').length

  const keepAll = (): void =>
    setSections((ss) => ss.map((s) => ({ ...s, rows: s.rows.map((x) => (x.state === 'proposed' ? { ...x, state: 'kept' } : x)) })))

  const edit = (row: Row, value: string): void => {
    const section = sections.find((s) => s.rows.some((x) => x.id === row.id))!
    setRow(section.id, { ...row, value, state: 'kept', why: 'Corrigé par toi.' }, false)
    setLines((l) => [...l, { kind: 'fact', text: `Tu as remplacé « ${row.value} » par « ${value} » (${row.label}).` }])
    setTimeout(
      () => setLines((l) => [...l, { kind: 'ai', text: 'Noté. Je revois ce qui en dépend : rien d’autre ne change.' }]),
      900,
    )
  }

  const answer = (q: Question, a: string): void => {
    setAnswers((x) => ({ ...x, [q.id]: a }))
    setWaiting(null)
  }

  // PROTOTYPE: one request is played for real — moving the backend to Firebase.
  const send = (): void => {
    const text = input.trim()
    if (!text) return
    setInput('')
    setLines((l) => [...l, { kind: 'theo', text }])
    if (!/firebase/i.test(text)) {
      setTimeout(() => setLines((l) => [...l, { kind: 'ai', text: 'Noté. (Maquette : seule une demande « Firebase » est jouée.)' }]), 700)
      return
    }
    const at = (ms: number, f: () => void): void => void setTimeout(f, ms)
    const services = ['auth', 'payments', 'programs']
    at(700, () =>
      setLines((l) => [...l, { kind: 'ai', text: 'Je remplace les trois services NestJS par un seul backend en Firebase Functions. Les paiements passeront par l’extension Stripe de Firebase.' }]),
    )
    at(1400, () =>
      setSections((ss) => ss.map((x) => ({ ...x, rows: x.rows.map((r) => (services.includes(r.id.split('.')[0]) ? { ...r, state: 'removing' } : r)) }))),
    )
    at(2300, () => {
      setSections((ss) => ss.map((x) => ({ ...x, rows: x.rows.filter((r) => !services.includes(r.id.split('.')[0])) })))
      setRow('parts', r({ id: 'firebase', label: 'Backend', value: 'backend/firebase', mono: true, why: 'Auth, paiements et programmes dans des Functions ; pas de serveur à gérer.', state: 'writing' }), true)
      setSelected('firebase')
    })
    at(2900, () => setRow('parts', r({ id: 'firebase.stack', child: true, label: 'Stack', value: 'Firebase', logo: 'Firebase', why: 'Functions en TypeScript ; Auth et Firestore inclus.', state: 'writing' }), true))
    at(3400, () => setRow('parts', r({ id: 'firebase.arch', child: true, label: 'Architecture', value: 'Un fichier par domaine', why: 'auth, payments, programs ; pas encore de recette du studio : à confirmer au premier ticket.', state: 'writing' }), true))
    at(4000, () => setRow('choices', r({ id: 'c1', label: 'Firebase Functions', value: 'pour le backend', why: 'Ta demande : un seul backend, sans serveur à gérer.', state: 'writing' }), false))
    at(4400, () => setRow('choices', r({ id: 'c2', label: 'Stripe', value: 'via l’extension Firebase', why: 'Les abonnements se gèrent depuis Firebase.', state: 'writing' }), false))
    at(4800, () => setRow('tools', r({ id: 'mcp4', label: 'MCP', value: 'firebase', mono: true, why: 'Lire Firestore, les règles et les Functions.', state: 'writing' }), true))
    at(5300, () => setLines((l) => [...l, { kind: 'activity', text: 'Backend → Firebase Functions · 3 parties retirées, 1 ajoutée', target: 'firebase' }]))
    at(5900, () =>
      setLines((l) => [...l, { kind: 'ai', text: 'C’est à jour à droite : l’arbre, les choix, les serveurs MCP et les étapes de création. Une chose à faire toi-même : créer le projet Firebase en ligne.' }]),
    )
  }

  const goTo = (id: string): void => {
    setSelected(nodeOfRow(id))
    setTimeout(() => document.getElementById(`row-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50)
    setFlash(id)
    setTimeout(() => setFlash(null), 900)
  }

  const minutes = `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')} s`

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-surface-travail text-foreground">
      {/* Header: the page title, the facts, the one verb */}
      <header className="flex h-11 shrink-0 items-center gap-3 border-b pl-24 pr-3">
        <FolderPlus className="size-4 text-muted-foreground" />
        <h1 className="text-page font-semibold">Nouveau projet</h1>
        <span className="flex items-center gap-2 text-note text-muted-foreground">
          {waiting ? (
            <StateLabel state="waitingOnYou" label="T’attend" />
          ) : thinking ? (
            <StateLabel state="active" label="L’IA travaille" muted />
          ) : created >= 0 && created < commands.length ? (
            <StateLabel state="active" label="Création" muted />
          ) : created >= commands.length ? (
            <StateLabel state="done" label="Créé" muted />
          ) : (
            <StateLabel state="pending" label="À valider" muted />
          )}
          <span className="h-3 w-px bg-border" />
          <span className="font-mono">{minutes}</span>
          <span>·</span>
          <span className="font-mono">{(12 + cursor * 1.4).toFixed(0)} k jetons</span>
        </span>
        <span className="flex-1" />
        {created < 0 && (
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" disabled={!thinking}>
            <Square className="size-3" /> Arrêter
          </Button>
        )}
        <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={onClose}>
          <X className="size-3.5" /> Quitter <Shortcut keys="Esc" />
        </Button>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Left: the conversation */}
        <section className="flex w-[44%] min-w-[420px] flex-col border-r bg-surface-panneau">
          <Conversation lines={lines} answers={answers} waiting={waiting} onAnswer={answer} onGo={goTo} thinking={thinking} />
          <div className="border-t p-3">
            <div className="flex items-end gap-2 rounded-md border bg-card px-3 py-2">
              <Textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    send()
                  }
                }}
                placeholder={waiting ? 'Réponds à la question, ou écris autre chose…' : 'Écris à l’IA…'}
                className="min-h-0 flex-1 resize-none border-0 bg-transparent p-0 text-ui shadow-none focus-visible:ring-0 dark:bg-transparent"
              />
              <Button size="icon" className="size-6 shrink-0" aria-label="Envoyer" onClick={send}>
                <ArrowUp className="size-3.5" />
              </Button>
            </div>
          </div>
        </section>

        {/* Right: the project being built */}
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-11 shrink-0 items-center gap-3 border-b px-4">
            <span className="text-ui font-medium">Le projet</span>
            <span className="font-mono text-note text-muted-foreground">
              {kept}/{all.length} retenues
            </span>
            <span className="flex-1" />
            {done && missing > 0 && created < 0 && (
              <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={keepAll}>
                Tout retenir
              </Button>
            )}
            {created < 0 ? (
              <Button size="sm" className="h-7 gap-1.5 text-ui" disabled={!done} onClick={() => setConfirm(true)}>
                Créer le projet… <Shortcut keys="⌘↵" />
              </Button>
            ) : (
              created >= commands.length && (
                <Button size="sm" className="h-7 gap-1.5 text-ui" onClick={onClose}>
                  Ouvrir les tickets
                </Button>
              )
            )}
          </div>
          <div className="flex min-h-0 flex-1">
            {/* The tree: what will exist on disk */}
            <div className="w-[300px] shrink-0 overflow-y-auto border-r px-2 py-3">
              <ProjectTree sections={sections} selected={selected} onSelect={setSelected} />
            </div>
            {/* The detail of the selected node: its decisions, why, editable */}
            <div className="min-w-0 flex-1 overflow-y-auto px-5 py-4">
              {created < 0 && <NodeDetail sections={sections} node={selected} flash={flash} onEdit={edit} />}
              {created >= 0 && <Creation step={created} commands={commands} />}
              {created >= commands.length && <FirstTickets sections={sections} />}
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        commands={commands}
        open={confirm}
        missing={missing}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false)
          keepAll()
          setCreated(0)
        }}
      />
    </div>
  )
}

function proofOf(x: Row): string | undefined {
  if (x.id === 'org') return 'github.com/Les-Ignobles/fitcoach'
  if (x.id === 'name' || x.id === 'where') return 'git init · exit 0'
  if (x.id.endsWith('.stack')) return 'exit 0'
  if (x.id.startsWith('m')) return 'AGENTS.md · a1f3c09'
  return undefined
}

// ── Left side ─────────────────────────────────────────────────────────────

function Conversation({
  lines,
  answers,
  waiting,
  thinking,
  onAnswer,
  onGo,
}: {
  lines: Line[]
  answers: Record<string, string>
  waiting: string | null
  thinking: boolean
  onAnswer: (q: Question, a: string) => void
  onGo: (id: string) => void
}): React.JSX.Element {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [lines.length, waiting])
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
      <div className="flex flex-col gap-3">
        {lines.map((l, i) => {
          if (l.kind === 'theo')
            return (
              <div key={i} className="ml-10 rounded-md border bg-card px-3 py-2 text-lecture">
                {l.text}
              </div>
            )
          if (l.kind === 'ai')
            return (
              <p key={i} className="text-lecture">
                {l.text}
              </p>
            )
          if (l.kind === 'fact')
            return (
              <div key={i} className="flex items-center gap-2 text-note text-muted-foreground">
                <CornerDownRight className="size-3" />
                {l.text}
              </div>
            )
          if (l.kind === 'activity')
            return (
              <button
                key={i}
                type="button"
                onClick={() => onGo(l.target)}
                className="flex h-7 items-center gap-2 rounded-md px-1 text-left text-note text-muted-foreground hover:bg-accent/60 hover:text-foreground"
              >
                <StateIcon state="done" muted size={12} />
                <span className="flex-1 truncate">{l.text}</span>
                <ChevronRight className="size-3" />
              </button>
            )
          const q = QUESTIONS[l.id]
          return <QuestionCard key={i} q={q} answer={answers[q.id]} open={waiting === q.id} onAnswer={(a) => onAnswer(q, a)} />
        })}
        {thinking && (
          <div className="flex items-center gap-2 text-note text-muted-foreground">
            <StateIcon state="active" muted size={12} />
            L’IA réfléchit…
          </div>
        )}
        <div ref={end} />
      </div>
    </div>
  )
}

function QuestionCard({
  q,
  answer,
  open,
  onAnswer,
}: {
  q: Question
  answer?: string
  open: boolean
  onAnswer: (a: string) => void
}): React.JSX.Element {
  const [picked, setPicked] = useState(q.options[0].label)
  if (!open)
    return (
      <div className="rounded-md border px-3 py-2">
        <div className="text-note text-muted-foreground">{q.header}</div>
        <div className="text-ui">{q.question}</div>
        <div className="mt-1 flex items-center gap-1.5 text-note text-muted-foreground">
          <CornerDownRight className="size-3" /> {answer}
        </div>
      </div>
    )
  return (
    <div className="overflow-hidden rounded-md border bg-card">
      <div className="border-b px-3 py-2.5">
        <div className="flex items-center gap-2 text-note text-muted-foreground">
          <StateLabel state="waitingOnYou" />
          <span>·</span>
          {q.header}
        </div>
        <div className="mt-1 text-ui font-medium">{q.question}</div>
      </div>
      {q.options.map((o, k) => (
        <button
          key={o.label}
          type="button"
          onClick={() => setPicked(o.label)}
          className={cn('flex w-full gap-3 border-b px-3 py-2.5 text-left', picked === o.label ? 'bg-accent' : 'hover:bg-accent/50')}
        >
          <span className={cn('mt-[3px] flex size-3.5 shrink-0 items-center justify-center rounded-full border-[1.5px]', picked === o.label ? 'border-foreground' : 'border-trait')}>
            {picked === o.label && <span className="size-1.5 rounded-full bg-foreground" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="text-ui font-medium">{o.label}</span>
              {k === 0 && <span className="text-note text-muted-foreground">recommandé</span>}
              <span className="ml-auto font-mono text-micro text-muted-foreground">{k + 1}</span>
            </span>
            <span className="block text-note text-muted-foreground">{o.why}</span>
          </span>
        </button>
      ))}
      <div className="flex items-center gap-2 px-3 py-2">
        <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => onAnswer(`${q.options[0].label} (recommandé, question passée)`)}>
          Passer
        </Button>
        <span className="flex-1" />
        <Button size="sm" className="h-7 gap-1.5 text-ui" onClick={() => onAnswer(picked)}>
          Répondre <Shortcut keys="⌘↵" />
        </Button>
      </div>
    </div>
  )
}

// ── Right side ────────────────────────────────────────────────────────────

const STATE_OF: Record<RowState, { icon: 'pending' | 'done' | 'active'; word: string; muted: boolean }> = {
  writing: { icon: 'active', word: 'L’IA écrit', muted: true },
  proposed: { icon: 'pending', word: 'Proposée', muted: true },
  kept: { icon: 'done', word: 'Retenue', muted: true },
  created: { icon: 'done', word: 'Créée', muted: false },
  removing: { icon: 'pending', word: 'Retirée', muted: true },
}

function DecisionRow({
  row,
  flash,
  onEdit,
  locked,
}: {
  row: Row
  flash: boolean
  onEdit: (row: Row, value: string) => void
  locked: boolean
}): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(row.value)
  const s = STATE_OF[row.state]
  const canEdit = !locked && row.state !== 'writing'
  return (
    <div
      id={`row-${row.id}`}
      className={cn('px-3 py-1.5 transition-colors', row.child && 'pl-8', flash && 'bg-accent', row.state === 'writing' && 'bg-accent/40')}
    >
      <div className="flex min-h-7 items-center gap-3">
        <span className={cn('w-28 shrink-0 text-note text-muted-foreground', !row.child && 'text-ui font-medium text-foreground')}>{row.label}</span>
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => setEditing(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && draft.trim() && draft !== row.value) {
                onEdit(row, draft.trim())
                setEditing(false)
              }
              if (e.key === 'Escape') setEditing(false)
            }}
            className="h-6 min-w-0 flex-1 rounded-[4px] border bg-background px-1.5 text-ui outline-none focus:ring-2 focus:ring-ring/50"
          />
        ) : (
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => {
              setDraft(row.value)
              setEditing(true)
            }}
            title={canEdit ? 'Modifier' : undefined}
            className={cn(
              'flex min-w-0 flex-1 items-center gap-1.5 rounded-[4px] px-1 -mx-1 text-left',
              row.mono ? 'font-mono text-note' : 'text-ui',
              canEdit && 'hover:bg-accent/60',
            )}
          >
            {row.logo && <StackLogo stack={row.logo} size={13} />}
            <span className="truncate">{row.value}</span>
          </button>
        )}
        {row.proof && <span className="shrink-0 font-mono text-micro text-muted-foreground">{row.proof}</span>}
        <span className="flex shrink-0 justify-end" title={s.word}>
          <StateIcon state={s.icon} muted={s.muted} size={13} />
        </span>
      </div>
      {row.why && <div className={cn('pb-0.5 text-note text-muted-foreground', 'pl-[124px]')}>{row.why}</div>}
    </div>
  )
}

function Creation({ step, commands }: { step: number; commands: string[] }): React.JSX.Element {
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-ui font-semibold">Création</h2>
      <div className="divide-y overflow-hidden rounded-md border bg-card">
        {commands.map((c, i) => {
          const state = i < step ? 'done' : i === step ? 'active' : 'pending'
          return (
            <div key={c} className="flex h-8 items-center gap-2.5 px-3">
              <StateIcon state={state} muted={state !== 'done'} size={12} />
              <span className={cn('min-w-0 flex-1 truncate font-mono text-note', state === 'pending' && 'text-muted-foreground')}>{c}</span>
              {i < step && <span className="font-mono text-micro text-muted-foreground">exit 0 · {(0.4 + i * 0.7).toFixed(1)} s</span>}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function FirstTickets({ sections }: { sections: Section[] }): React.JSX.Element {
  const parts = sections.find((x) => x.id === 'parts')?.rows ?? []
  const tickets = parts
    .filter((r) => !r.child)
    .map((p, k) => {
      const arch = parts.find((r) => r.id === `${p.id}.arch`)?.value ?? ''
      const verb = arch === 'À concevoir' ? 'Concevoir' : 'Poser'
      return [`FIT-${k + 1}`, `${verb} l’architecture de ${p.value}${arch && arch !== 'À concevoir' ? ` (${arch.replace(/^Recette « (.*) »$/, '$1')})` : ''}`]
    })
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-ui font-semibold">Premiers tickets</h2>
      <div className="divide-y overflow-hidden rounded-md border bg-card">
        {tickets.map(([id, title]) => (
          <div key={id} className="flex h-8 items-center gap-3 px-3">
            <StateIcon state="todo" size={14} />
            <span className="w-12 font-mono text-note text-muted-foreground">{id}</span>
            <Ticket className="size-3.5 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate text-ui">{title}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

function ConfirmDialog({
  commands,
  open,
  missing,
  onClose,
  onConfirm,
}: {
  commands: string[]
  open: boolean
  missing: number
  onClose: () => void
  onConfirm: () => void
}): React.JSX.Element {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-3 sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>Créer le projet</DialogTitle>
          <DialogDescription className="text-ui">
            {missing > 0
              ? `${missing} décisions encore proposées seront retenues telles quelles.`
              : 'Toutes les décisions sont retenues.'}
          </DialogDescription>
        </DialogHeader>
        <div className="divide-y rounded-md border">
          {commands.map((c) => (
            <div key={c} className="px-3 py-1.5 font-mono text-note">
              {c}
            </div>
          ))}
        </div>
        <p className="text-note text-muted-foreground">Le dépôt GitHub est la seule action qui ne se défait pas d’un clic.</p>
        <DialogFooter>
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={onClose}>
            Annuler <Shortcut keys="Esc" />
          </Button>
          <Button size="sm" className="h-7 gap-1.5 text-ui" onClick={onConfirm}>
            Créer <Shortcut keys="⌘↵" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── The tree ──────────────────────────────────────────────────────────────

type TreeNode = {
  id: string
  name: string
  depth: number
  /** a file rather than a folder */
  file?: boolean
  meta?: string
  logo?: string
  rows: Row[]
}

/** Which node shows a decision: a part's own rows, the manifest, .mcp.json, else the project. */
function nodeOfRow(id: string): string {
  const base = id.split('.')[0]
  if (['landing', 'mobile', 'auth', 'payments', 'programs', 'firebase'].includes(base)) return base
  if (/^m\d/.test(id) || /^c\d/.test(id)) return 'agents'
  if (/^mcp/.test(id)) return 'mcp'
  return 'root'
}

function treeOf(sections: Section[]): TreeNode[] {
  const rows = (id: string): Row[] => sections.find((s) => s.id === id)?.rows ?? []
  const project = rows('project')
  const parts = rows('parts').filter((r) => !r.child)
  const name = project.find((r) => r.id === 'name')?.value
  const nodes: TreeNode[] = [
    {
      id: 'root',
      name: name ? `${name}/` : 'nouveau projet',
      depth: 0,
      meta: project.find((r) => r.id === 'org')?.value,
      rows: [...project, ...rows('tools').filter((r) => r.id === 'wf')],
    },
  ]
  const groups = [...new Set(parts.map((p) => p.value.split('/')[0]))]
  for (const g of groups) {
    nodes.push({ id: `group:${g}`, name: `${g}/`, depth: 1, rows: [] })
    for (const p of parts.filter((x) => x.value.startsWith(`${g}/`))) {
      const children = rows('parts').filter((r) => r.id.startsWith(`${p.id}.`))
      const stack = children.find((r) => r.id.endsWith('.stack'))
      const arch = children.find((r) => r.id.endsWith('.arch'))
      nodes.push({
        id: p.id,
        name: `${p.value.split('/').slice(1).join('/')}/`,
        depth: 2,
        logo: stack?.logo,
        meta: [stack?.value, arch?.value.replace(/^Recette « (.*) »$/, '$1')].filter(Boolean).join(' · ') || p.label,
        rows: [p, ...children],
      })
    }
  }
  const manifest = [...rows('manifest'), ...rows('choices')]
  if (manifest.length) nodes.push({ id: 'agents', name: 'AGENTS.md', depth: 1, file: true, meta: 'le manifeste', rows: manifest })
  const mcp = rows('tools').filter((r) => r.id.startsWith('mcp'))
  if (mcp.length) nodes.push({ id: 'mcp', name: '.mcp.json', depth: 1, file: true, meta: mcp.map((r) => r.value).join(' · '), rows: mcp })
  return nodes
}

/** One icon for a node: what it holds, at a glance. */
function stateOfNode(rows: Row[]): { state: 'active' | 'done' | 'pending'; muted: boolean } | null {
  if (rows.length === 0) return null
  if (rows.some((r) => r.state === 'writing')) return { state: 'active', muted: true }
  if (rows.every((r) => r.state === 'removing')) return { state: 'pending', muted: true }
  if (rows.every((r) => r.state === 'created')) return { state: 'done', muted: false }
  if (rows.every((r) => r.state === 'kept' || r.state === 'created')) return { state: 'done', muted: true }
  return { state: 'pending', muted: true }
}

function ProjectTree({
  sections,
  selected,
  onSelect,
}: {
  sections: Section[]
  selected: string
  onSelect: (id: string) => void
}): React.JSX.Element {
  const nodes = treeOf(sections)
  return (
    <div className="flex flex-col">
      {nodes.map((n) => {
        const st = stateOfNode(n.rows)
        const writing = n.rows.some((r) => r.state === 'writing')
        const removing = n.rows.length > 0 && n.rows.every((r) => r.state === 'removing')
        const selectable = n.rows.length > 0
        return (
          <button
            key={n.id}
            type="button"
            disabled={!selectable}
            onClick={() => onSelect(n.id)}
            className={cn(
              'flex min-h-8 items-center gap-1.5 rounded-md pr-2 text-left transition-colors',
              selected === n.id ? 'bg-accent' : selectable && 'hover:bg-accent/50',
              writing && 'bg-accent/40',
              removing && 'opacity-40 line-through',
            )}
            style={{ paddingLeft: 8 + n.depth * 14 }}
          >
            {n.logo ? (
              <StackLogo stack={n.logo} size={13} />
            ) : (
              <span className="flex size-[13px] items-center justify-center text-muted-foreground">
                {n.file ? <FileText className="size-3.5" /> : <Folder className="size-3.5" />}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className={cn('block truncate font-mono text-note', n.depth === 0 && 'font-semibold text-foreground')}>{n.name}</span>
              {n.meta && <span className="block truncate text-micro text-muted-foreground">{n.meta}</span>}
            </span>
            {st && <StateIcon state={st.state} muted={st.muted} size={12} />}
          </button>
        )
      })}
    </div>
  )
}

const NODE_TITLES: Record<string, string> = { root: 'Le projet', agents: 'Le manifeste', mcp: 'Les serveurs MCP' }

function NodeDetail({
  sections,
  node,
  flash,
  onEdit,
}: {
  sections: Section[]
  node: string
  flash: string | null
  onEdit: (row: Row, value: string) => void
}): React.JSX.Element {
  const n = treeOf(sections).find((x) => x.id === node)
  if (!n || n.rows.length === 0) return <div className="text-ui text-muted-foreground">Choisis un dossier dans l’arborescence.</div>
  return (
    <section>
      <h2 className={cn('mb-1 text-ui font-semibold', !NODE_TITLES[n.id] && 'font-mono')}>{NODE_TITLES[n.id] ?? n.name}</h2>
      <p className="mb-3 text-note text-muted-foreground">Clique une valeur pour la modifier. ◌ proposée, ✓ retenue.</p>
      <div className="divide-y overflow-hidden rounded-md border bg-card">
        {n.rows.map((row) => (
          <DecisionRow key={row.id} row={{ ...row, child: false }} flash={flash === row.id} onEdit={onEdit} locked={false} />
        ))}
      </div>
    </section>
  )
}
