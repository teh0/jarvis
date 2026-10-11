/**
 * PROTOTYPE — throwaway. The project set-up tunnel (.scratch/onboarding/map.md),
 * to click through and react to. Steps 1 and 2 read the real folders and the
 * real detection; everything after is simulated. Nothing is saved.
 */
import { useEffect, useMemo, useState } from 'react'
import { Check, FolderOpen, FolderPlus, GitBranch, Plus, X } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { SettingsSection, RowGroup, SettingsRow, EmptyRow, Segments } from '@/components/design/settings'
import { Shortcut } from '@/components/design/misc'
import StackLogo from './StackLogo'
import type { Candidate, Project, Scope } from '../../shared/types'

type Mode = 'import' | 'create'
type StepId = 'start' | 'create' | 'folder' | 'found' | 'tools' | 'connections' | 'sheets' | 'figma' | 'ready'

const STEP_NAMES: Record<StepId, string> = {
  start: 'Départ',
  create: 'Création',
  folder: 'Le dossier',
  found: 'Ce qu’on a trouvé',
  tools: 'Les outils de l’IA',
  connections: 'Les connexions',
  sheets: 'Les fiches',
  figma: 'Figma',
  ready: 'C’est prêt',
}

const stepsOf = (mode: Mode): StepId[] =>
  mode === 'create'
    ? ['start', 'create', 'found', 'tools', 'connections', 'sheets', 'figma', 'ready']
    : ['start', 'folder', 'found', 'tools', 'connections', 'sheets', 'figma', 'ready']

/** When the picked folder isn't a known project yet: a pol-like monorepo. */
const MOCK_SCOPES: Scope[] = [
  { path: 'apps/mobile/', stack: 'Flutter', skill: 'dev-flutter', evidence: 'pubspec.yaml', isLibrary: false, skillInstalled: false },
  { path: 'apps/admin/', stack: 'Next.js', skill: 'dev-nextjs', evidence: 'next dans package.json', isLibrary: false, skillInstalled: false },
  { path: 'supabase/', stack: 'Supabase', skill: 'dev-supabase', evidence: 'supabase/config.toml', isLibrary: false, skillInstalled: false },
]

type FoundRow = Scope & { kept: boolean; tooling?: boolean }

export default function PrototypeMiseEnPlace({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [mode, setMode] = useState<Mode>('import')
  const steps = stepsOf(mode)
  const [step, setStep] = useState<StepId>('start')
  const index = steps.indexOf(step)

  const [candidates, setCandidates] = useState<Candidate[] | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [picked, setPicked] = useState<{ name: string; path: string; slug: string } | null>(null)
  const [name, setName] = useState('')
  const [found, setFound] = useState<FoundRow[]>([])

  useEffect(() => {
    void window.atelier.candidates().then(setCandidates)
    void window.atelier.projects().then(setProjects)
  }, [])

  // The folder decides what step 2 shows: the real detection for a known project.
  useEffect(() => {
    const p = projects.find((x) => x.path === picked?.path)
    const scopes = p?.scopes.length ? p.scopes : MOCK_SCOPES
    setFound([
      ...scopes.map((s) => ({ ...s, kept: true })),
      { path: 'packages/eslint-config/', stack: 'TypeScript', skill: '—', evidence: 'package.json', isLibrary: true, skillInstalled: false, kept: false, tooling: true },
    ])
  }, [picked, projects])

  const projectName = mode === 'create' ? name || 'nouveau-projet' : (picked?.name ?? '')
  const canContinue =
    (step === 'folder' && !!picked) || (step === 'create' && !!name.trim()) || !['folder', 'create'].includes(step)
  const next = (): void => {
    if (!canContinue) return
    if (index < steps.length - 1) setStep(steps[index + 1])
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Enter' && e.metaKey) next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="fixed inset-0 z-50 flex bg-surface-travail text-foreground">
      {/* The steps rail */}
      <aside className="flex w-[240px] shrink-0 flex-col border-r bg-surface-cadre px-3 pt-12 pb-4">
        <div className="mb-4 px-2">
          <div className="text-note text-muted-foreground">{mode === 'create' ? 'Nouveau projet' : 'Importer un projet'}</div>
          <div className="truncate text-ui font-semibold">{projectName || 'Mise en place'}</div>
        </div>
        <ol className="flex flex-col gap-0.5">
          {steps.map((s, i) => {
            const state: StateName = i < index ? 'done' : i === index ? 'active' : 'pending'
            const reachable = i <= index
            return (
              <li key={s}>
                <button
                  type="button"
                  disabled={!reachable}
                  onClick={() => setStep(s)}
                  className={cn(
                    'flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-ui',
                    i === index ? 'bg-accent font-medium' : reachable ? 'hover:bg-accent/60' : 'text-muted-foreground',
                  )}
                >
                  {i === index ? (
                    <span className="flex size-3.5 items-center justify-center font-mono text-micro">{i}</span>
                  ) : (
                    <StateIcon state={state} muted />
                  )}
                  {STEP_NAMES[s]}
                </button>
              </li>
            )
          })}
        </ol>
        <div className="mt-auto px-2 text-note text-muted-foreground">
          Quitter garde ce qui est fait : la mise en place se reprend depuis le projet.
        </div>
      </aside>

      {/* The step */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center gap-3 border-b px-4 pt-0">
          <h1 className="flex-1 text-page font-semibold">{STEP_NAMES[step]}</h1>
          <span className="font-mono text-note text-muted-foreground">
            {index}/{steps.length - 1}
          </span>
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={onClose}>
            <X className="size-3.5" />
            Quitter <Shortcut keys="Esc" />
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[760px] px-6 py-6">
            {step === 'start' && <StartStep mode={mode} onMode={setMode} />}
            {step === 'create' && <CreateStep name={name} onName={setName} />}
            {step === 'folder' && <FolderStep candidates={candidates} projects={projects} picked={picked} onPick={setPicked} />}
            {step === 'found' && <FoundStep rows={found} onRows={setFound} />}
            {step === 'tools' && <ToolsStep rows={found.filter((r) => r.kept && !r.isLibrary)} />}
            {step === 'connections' && <ConnectionsStep />}
            {step === 'sheets' && <SheetsStep rows={found.filter((r) => r.kept && !r.isLibrary)} />}
            {step === 'figma' && <FigmaStep />}
            {step === 'ready' && <ReadyStep mode={mode} name={projectName} rows={found.filter((r) => r.kept)} />}
          </div>
        </div>

        <footer className="flex h-13 shrink-0 items-center gap-2 border-t px-4">
          <Button variant="ghost" size="sm" className="h-7 text-ui" disabled={index === 0} onClick={() => setStep(steps[index - 1])}>
            Retour
          </Button>
          <span className="flex-1" />
          {step === 'figma' && (
            <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={next}>
              Passer
            </Button>
          )}
          {step === 'ready' ? (
            <Button size="sm" className="h-7 gap-1.5 text-ui" onClick={onClose}>
              Créer le premier ticket <Shortcut keys="⌘↵" />
            </Button>
          ) : (
            <Button size="sm" className="h-7 gap-1.5 text-ui" disabled={!canContinue} onClick={next}>
              Continuer <Shortcut keys="⌘↵" />
            </Button>
          )}
        </footer>
      </main>
    </div>
  )
}

function ChoiceRow({
  icon,
  title,
  detail,
  selected,
  onSelect,
}: {
  icon: React.ReactNode
  title: string
  detail: string
  selected: boolean
  onSelect: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-3 rounded-md border px-4 py-3 text-left',
        selected ? 'border-foreground/40 bg-accent' : 'hover:bg-accent/50',
      )}
    >
      <span className="text-muted-foreground">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-ui font-medium">{title}</span>
        <span className="block text-note text-muted-foreground">{detail}</span>
      </span>
      {selected && <Check className="size-4" />}
    </button>
  )
}

function StartStep({ mode, onMode }: { mode: Mode; onMode: (m: Mode) => void }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <ChoiceRow
        icon={<FolderOpen className="size-5" />}
        title="Importer un dossier"
        detail="Un dépôt git déjà sur ce Mac : Basta, pol…"
        selected={mode === 'import'}
        onSelect={() => onMode('import')}
      />
      <ChoiceRow
        icon={<FolderPlus className="size-5" />}
        title="Créer un projet"
        detail="Un dossier, un squelette par stack, un dépôt GitHub privé."
        selected={mode === 'create'}
        onSelect={() => onMode('create')}
      />
    </div>
  )
}

const CREATE_STACKS = [
  { stack: 'Flutter', folder: 'apps/mobile', cmd: 'flutter create --empty --org {org} apps/mobile' },
  { stack: 'Next.js', folder: 'apps/admin', cmd: 'create-next-app apps/admin --yes --skip-install --disable-git' },
  { stack: 'NestJS', folder: 'apps/api', cmd: 'nest new apps/api --package-manager pnpm --skip-git' },
  { stack: 'Supabase', folder: 'supabase', cmd: 'supabase init' },
  { stack: 'Firebase', folder: '—', cmd: '' },
]

function CreateStep({ name, onName }: { name: string; onName: (s: string) => void }): React.JSX.Element {
  const [org, setOrg] = useState('Les-Ignobles')
  const [stacks, setStacks] = useState<string[]>(['Flutter', 'Supabase'])
  const [flutterOrg, setFlutterOrg] = useState('com.lesignobles')
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nom'
  const chosen = CREATE_STACKS.filter((s) => stacks.includes(s.stack))
  return (
    <>
      <SettingsSection title="Le projet">
        <RowGroup>
          <SettingsRow label="Nom">
            <Input autoFocus value={name} onChange={(e) => onName(e.target.value)} placeholder="fitness-camp" className="h-7 w-64 text-ui" />
          </SettingsRow>
          <SettingsRow label="Emplacement" description="Le dossier créé sur ce Mac">
            <span className="font-mono text-note text-muted-foreground">~/Sites/les-ignobles/clients/{slug}</span>
          </SettingsRow>
          <SettingsRow label="Organisation GitHub">
            <Segments
              label="Organisation"
              value={org}
              onChoose={setOrg}
              options={[
                { id: 'Les-Ignobles', name: 'Les-Ignobles' },
                { id: 'client', name: 'Celle du client…' },
              ]}
            />
          </SettingsRow>
        </RowGroup>
      </SettingsSection>
      <SettingsSection title="Les stacks">
        <RowGroup>
          {CREATE_STACKS.map((s) => (
            <label key={s.stack} className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2">
              <Checkbox
                checked={stacks.includes(s.stack)}
                onCheckedChange={(c) => setStacks((l) => (c ? [...l, s.stack] : l.filter((x) => x !== s.stack)))}
              />
              <StackLogo stack={s.stack} />
              <span className="min-w-0 flex-1">
                <span className="block text-ui font-medium">{s.stack}</span>
                <span className="block font-mono text-note text-muted-foreground">
                  {s.cmd ? s.folder : 'à faire toi-même : créer le projet Firebase, puis flutterfire configure'}
                </span>
              </span>
            </label>
          ))}
          {stacks.includes('Flutter') && (
            <SettingsRow label="Identifiant de l’app" description="Le préfixe du bundle iOS et du package Android">
              <Input value={flutterOrg} onChange={(e) => setFlutterOrg(e.target.value)} className="h-7 w-56 font-mono text-note" />
            </SettingsRow>
          )}
        </RowGroup>
      </SettingsSection>
      <SettingsSection title="Ce que l’atelier va faire">
        <RowGroup>
          <pre className="overflow-x-auto px-3 py-2.5 font-mono text-note leading-5 text-muted-foreground">
            {[
              `mkdir ~/Sites/les-ignobles/clients/${slug} && git init`,
              ...chosen.filter((s) => s.cmd).map((s) => s.cmd.replace('{org}', flutterOrg)),
              chosen.some((s) => ['Next.js', 'NestJS'].includes(s.stack)) ? 'pnpm install' : null,
              'git commit -m "Squelette"',
            ]
              .filter(Boolean)
              .join('\n')}
          </pre>
          <EmptyRow>
            Le dépôt privé <span className="font-mono text-note text-foreground">{org === 'client' ? '<client>' : org}/{slug}</span> se crée à
            la fin, quand tu confirmes.
          </EmptyRow>
        </RowGroup>
      </SettingsSection>
    </>
  )
}

function FolderStep({
  candidates,
  projects,
  picked,
  onPick,
}: {
  candidates: Candidate[] | null
  projects: Project[]
  picked: { path: string } | null
  onPick: (c: { name: string; path: string; slug: string }) => void
}): React.JSX.Element {
  const [q, setQ] = useState('')
  const all = useMemo(() => {
    const known = projects.map((p) => ({ name: p.name, path: p.path, slug: p.slug, branch: p.git.branch }))
    const rest = (candidates ?? []).filter((c) => !known.some((k) => k.path === c.path))
    return [...known, ...rest].filter((c) => `${c.slug} ${c.path}`.toLowerCase().includes(q.toLowerCase()))
  }, [candidates, projects, q])
  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Chercher parmi ${all.length} dépôts`} className="h-8 flex-1 text-ui" />
        <Button variant="outline" size="sm" className="h-8 text-ui">
          Choisir un autre dossier…
        </Button>
      </div>
      <RowGroup>
        {candidates === null && <EmptyRow>Lecture du disque…</EmptyRow>}
        {all.slice(0, 40).map((c) => (
          <button
            key={c.path}
            type="button"
            onClick={() => onPick(c)}
            className={cn('flex h-11 w-full items-center gap-3 px-3 text-left', picked?.path === c.path ? 'bg-accent' : 'hover:bg-accent/50')}
          >
            <Check className={cn('size-3.5', picked?.path === c.path ? 'opacity-100' : 'opacity-0')} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-mono text-note text-foreground">{c.slug}</span>
              <span className="block truncate font-mono text-note text-muted-foreground">{c.path.replace(/^\/Users\/[^/]+/, '~')}</span>
            </span>
            <span className="flex items-center gap-1 font-mono text-note text-muted-foreground">
              <GitBranch className="size-3" />
              <span className="max-w-[220px] truncate">{c.branch}</span>
            </span>
          </button>
        ))}
      </RowGroup>
    </>
  )
}

function FoundStep({ rows, onRows }: { rows: FoundRow[]; onRows: (r: FoundRow[]) => void }): React.JSX.Element {
  const set = (i: number, patch: Partial<FoundRow>): void => onRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  return (
    <SettingsSection title={`Sous-projets ${rows.filter((r) => r.kept).length}`}>
      <RowGroup>
        {rows.map((r, i) => (
          <div key={r.path} className={cn('flex h-11 items-center gap-3 px-3', !r.kept && 'text-muted-foreground')}>
            <Checkbox checked={r.kept} onCheckedChange={(c) => set(i, { kept: !!c })} />
            <span className="w-[180px] truncate font-mono text-note text-foreground">{r.path}</span>
            <span className="flex w-[120px] items-center gap-1.5 text-ui">
              <StackLogo stack={r.stack} size={14} />
              {r.stack}
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-note text-muted-foreground">
              {r.tooling ? 'outillage · ' : ''}
              {r.evidence}
            </span>
            <Segments
              label="Rôle"
              value={r.isLibrary ? 'lib' : 'app'}
              onChoose={(v) => set(i, { isLibrary: v === 'lib' })}
              options={[
                { id: 'app', name: 'App' },
                { id: 'lib', name: 'Librairie' },
              ]}
            />
          </div>
        ))}
        <EmptyRow
          action={
            <Button variant="ghost" size="sm" className="h-7 gap-1 text-ui">
              <Plus className="size-3.5" /> Ajouter un dossier…
            </Button>
          }
        >
          Un sous-projet manque ?
        </EmptyRow>
      </RowGroup>
    </SettingsSection>
  )
}

function ToolsStep({ rows }: { rows: FoundRow[] }): React.JSX.Element {
  const [workflows, setWorkflows] = useState<string[]>(['superpowers'])
  const [byDefault, setByDefault] = useState('superpowers')
  const stacks = [...new Set(rows.map((r) => r.stack))]
  const SKILLS: Record<string, { name: string; state: StateName; word: string }> = {
    Flutter: { name: 'dev-flutter', state: 'done', word: 'Incluse' },
    'Next.js': { name: 'dev-nextjs', state: 'done', word: 'Incluse' },
    NestJS: { name: 'dev-nestjs', state: 'pending', word: 'À écrire' },
    Supabase: { name: 'supabase · officielle', state: 'pending', word: 'Proposée' },
    Firebase: { name: 'dev-firebase', state: 'pending', word: 'À écrire' },
  }
  return (
    <>
      <SettingsSection title="Workflows">
        <RowGroup>
          {[
            { id: 'superpowers', name: 'superpowers', detail: 'Entretien, plan, code · vendor/superpowers', available: true },
            { id: 'mattpocock', name: 'Matt Pocock', detail: 'Grilling, prototype, TDD · pas encore dans l’atelier', available: false },
          ].map((w) => (
            <label key={w.id} className={cn('flex min-h-11 items-center gap-3 px-3 py-2', !w.available && 'text-muted-foreground')}>
              <Checkbox
                disabled={!w.available}
                checked={workflows.includes(w.id)}
                onCheckedChange={(c) => setWorkflows((l) => (c ? [...l, w.id] : l.filter((x) => x !== w.id)))}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-ui font-medium">{w.name}</span>
                <span className="block text-note text-muted-foreground">{w.detail}</span>
              </span>
              {w.available && workflows.includes(w.id) ? (
                <button
                  type="button"
                  onClick={() => setByDefault(w.id)}
                  className={cn('h-5 rounded-[4px] px-2 text-note', byDefault === w.id ? 'bg-accent font-medium' : 'text-muted-foreground hover:text-foreground')}
                >
                  {byDefault === w.id ? 'Par défaut' : 'Mettre par défaut'}
                </button>
              ) : (
                !w.available && <StateLabel state="pending" label="À ajouter" muted />
              )}
            </label>
          ))}
        </RowGroup>
      </SettingsSection>
      <SettingsSection title="Skills par stack">
        <RowGroup>
          {stacks.map((s) => {
            const k = SKILLS[s] ?? { name: '—', state: 'pending' as StateName, word: 'Aucune' }
            return (
              <SettingsRow
                key={s}
                label={
                  <span className="flex items-center gap-1.5">
                    <StackLogo stack={s} size={14} />
                    {s}
                  </span>
                }
                description={<span className="font-mono">{k.name}</span>}
              >
                {k.word === 'Proposée' && (
                  <Button variant="outline" size="sm" className="h-6 text-note">
                    Installer
                  </Button>
                )}
                <StateLabel state={k.state} label={k.word} muted />
              </SettingsRow>
            )
          })}
        </RowGroup>
      </SettingsSection>
    </>
  )
}

function ConnectionsStep(): React.JSX.Element {
  const [added, setAdded] = useState<string[]>(['firebase'])
  return (
    <>
      <SettingsSection title="Trouvées dans le projet">
        <RowGroup>
          <SettingsRow label="supabase" description=".mcp.json · le jeton est écrit dans le fichier" mono>
            <Button variant="outline" size="sm" className="h-6 text-note">
              Passer en variable
            </Button>
            <StateLabel state="error" label="Secret en clair" />
          </SettingsRow>
          <SettingsRow label="github" description="gh · compte theochampion" mono>
            <StateLabel state="done" label="Connecté" muted />
          </SettingsRow>
        </RowGroup>
      </SettingsSection>
      <SettingsSection title="Proposées pour ta stack">
        <RowGroup>
          {[
            { id: 'firebase', name: 'firebase', detail: 'firebase-tools mcp · Firestore, Auth, règles', token: null },
            { id: 'codemagic', name: 'codemagic', detail: 'lexandro/codemagic-mcp · lecture seule, suit les builds', token: 'CODEMAGIC_TOKEN' },
          ].map((c) => (
            <div key={c.id} className="flex min-h-11 items-center gap-3 px-3 py-2">
              <Checkbox checked={added.includes(c.id)} onCheckedChange={(v) => setAdded((l) => (v ? [...l, c.id] : l.filter((x) => x !== c.id)))} />
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-note">{c.name}</span>
                <span className="block text-note text-muted-foreground">{c.detail}</span>
              </span>
              {c.token && added.includes(c.id) && (
                <span className="flex items-center gap-2 text-note text-muted-foreground">
                  jeton dans
                  <Input defaultValue={c.token} className="h-6 w-40 font-mono text-note" />
                </span>
              )}
            </div>
          ))}
        </RowGroup>
      </SettingsSection>
    </>
  )
}

type Field = {
  id: string
  label: string
  value: string
  checks: string[]
  question?: { text: string; options: string[] }
}

/** What the agent would write for each stack: one line per sub-project, backends included. */
const PER_STACK: Record<string, { name: string; view?: string; launch: string; verify: string; checks: string[] }> = {
  Flutter: {
    name: 'App',
    view: 'Simulateur iOS',
    launch: 'flutter run dans {p}, sur l’iPhone 16, flavor dev.',
    verify: 'flutter test dans {p}.',
    checks: ['flutter 3.35 installé', 'flavor dev dans {p}/ios'],
  },
  'Next.js': {
    name: 'Back-office',
    view: 'Navigateur',
    launch: 'pnpm dev dans {p}, puis http://localhost:3000.',
    verify: 'pnpm test dans {p}.',
    checks: ['script dev dans {p}/package.json'],
  },
  NestJS: {
    name: 'API',
    launch: 'pnpm start:dev dans {p}, puis http://localhost:3001.',
    verify: 'pnpm test dans {p}.',
    checks: ['script start:dev dans {p}/package.json'],
  },
  Supabase: {
    name: 'Supabase',
    launch: 'rien à lancer : l’app et le back-office utilisent le projet de dev en ligne. En local si besoin : supabase start dans {p} (Docker).',
    verify: 'supabase test db dans {p}.',
    checks: ['URL du projet de dev dans le .env de l’app', '{p}/config.toml présent'],
  },
  Firebase: {
    name: 'Firebase',
    launch: 'rien à lancer : les fonctions et les règles du projet de dev. Pour les tester : firebase emulators:start dans {p}.',
    verify: 'firebase emulators:exec "npm test" dans {p}.',
    checks: ['{p}/firebase.json présent', 'aucun émulateur lancé par l’app'],
  },
}

function fieldsFor(rows: FoundRow[]): Field[] {
  const parts = rows.map((r) => {
    const k = PER_STACK[r.stack] ?? { name: r.path, launch: 'à décrire : stack inconnue de l’atelier ({p}).', verify: '—', checks: [] }
    const p = r.path.replace(/\/$/, '')
    const fill = (t: string): string => t.replaceAll('{p}', p)
    return { name: k.name, view: k.view, p, launch: fill(k.launch), verify: fill(k.verify), checks: k.checks.map(fill) }
  })
  const lines = (pick: (x: (typeof parts)[number]) => string): string => parts.map((x) => `${x.name} : ${pick(x)}`).join('\n')
  const views = [...new Set(parts.map((x) => x.view).filter(Boolean))]
  return [
    {
      id: 'view',
      label: 'Voir',
      value: views.join(' · ') || 'Terminal',
      checks: parts.filter((x) => x.view).map((x) => `${x.p} : ${x.name} → ${x.view}`),
    },
    { id: 'launch', label: 'Lancer', value: lines((x) => x.launch), checks: parts.flatMap((x) => x.checks) },
    {
      id: 'signIn',
      label: 'Entrer',
      value: 'Compte de test : test@basta.app ; mot de passe dans .env.local, TEST_PASSWORD.',
      checks: ['.env.local présent', 'TEST_PASSWORD défini (valeur non lue)'],
      question: {
        text: 'Le README parle de deux comptes de test. Lequel la démo utilise ?',
        options: ['test@basta.app (recommandé : il a des recettes)', 'demo@basta.app'],
      },
    },
    { id: 'verify', label: 'Vérifier', value: lines((x) => x.verify), checks: ['dossiers de tests présents'] },
    {
      id: 'guardrails',
      label: 'Garde-fous',
      value: 'Ne jamais lancer de migration ni de déploiement sur les projets de prod (Supabase et Firebase).\nLa version : seule la livraison la change.',
      checks: ['deux projets par backend : dev et prod'],
    },
    {
      id: 'release',
      label: 'Livraison',
      value: 'App : tag app-v<version> → Codemagic → TestFlight et piste interne.\nBack-office : part à la fusion.\nBackends : déployés par la livraison, avant l’app.',
      checks: ['codemagic.yaml : déclenché par app-v*'],
    },
  ]
}

function SheetsStep({ rows }: { rows: FoundRow[] }): React.JSX.Element {
  const key = rows.map((r) => r.path).join()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const FIELDS = useMemo(() => fieldsFor(rows), [key])
  // The agent reads the repo and proposes field after field; simulated by a timer.
  const [shown, setShown] = useState(0)
  const [accepted, setAccepted] = useState<string[]>([])
  const [answered, setAnswered] = useState(false)
  useEffect(() => {
    if (shown >= FIELDS.length) return
    const blocked = FIELDS[shown - 1]?.question && !answered
    if (blocked) return
    const id = setTimeout(() => setShown((n) => n + 1), 1100)
    return () => clearTimeout(id)
  }, [shown, answered, FIELDS])
  const reading = shown < FIELDS.length && !(FIELDS[shown - 1]?.question && !answered)
  return (
    <>
      <div className="mb-4 flex h-8 items-center gap-3">
        {reading ? (
          <StateLabel state="active" label={`L’agent lit le dépôt… ${shown}/${FIELDS.length}`} large />
        ) : shown < FIELDS.length ? (
          <StateLabel state="waitingOnYou" label="Une question t’attend" large />
        ) : (
          <StateLabel state="done" label="Fiche proposée et contrôlée" large muted />
        )}
        <span className="flex-1" />
        {shown >= FIELDS.length && (
          <Button variant="outline" size="sm" className="h-7 text-ui" onClick={() => setAccepted(FIELDS.map((f) => f.id))}>
            Tout accepter
          </Button>
        )}
      </div>
      <div className="flex flex-col gap-3">
        {FIELDS.slice(0, shown).map((f) => {
          const ok = accepted.includes(f.id)
          const waiting = f.question && !answered
          return (
            <div key={f.id} className="rounded-md border bg-card">
              <div className="flex h-10 items-center gap-2 border-b px-3">
                <StateIcon state={ok ? 'done' : waiting ? 'waitingOnYou' : 'pending'} muted={!waiting} />
                <span className="flex-1 text-ui font-medium">{f.label}</span>
                {!waiting && !ok && (
                  <>
                    <Button variant="ghost" size="sm" className="h-6 text-note">
                      Modifier
                    </Button>
                    <Button size="sm" className="h-6 text-note" onClick={() => setAccepted((l) => [...l, f.id])}>
                      Accepter
                    </Button>
                  </>
                )}
                {ok && <span className="text-note text-muted-foreground">Accepté</span>}
              </div>
              {waiting ? (
                <div className="flex flex-col gap-2 px-3 py-3">
                  <div className="text-ui">{f.question!.text}</div>
                  {f.question!.options.map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setAnswered(true)}
                      className="rounded-md border px-3 py-2 text-left text-ui hover:bg-accent/60"
                    >
                      {o}
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  <pre className="px-3 py-2.5 font-mono text-note leading-5 whitespace-pre-wrap">{f.value}</pre>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 border-t px-3 py-2">
                    {f.checks.map((c) => (
                      <span key={c} className="flex items-center gap-1.5 text-note text-muted-foreground">
                        <StateIcon state="done" muted size={12} />
                        {c}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}

const FIGMA_TEAMS = [
  {
    team: 'Les Ignobles',
    projects: [
      { id: 'basta-app', name: 'Basta — App', files: ['App mobile', 'Onboarding', 'Design system'] },
      { id: 'basta-bo', name: 'Basta — Back-office', files: ['Back-office'] },
      { id: 'echo', name: 'Echo', files: ['App', 'Site'] },
    ],
  },
  { team: 'Basta (équipe du client)', projects: [{ id: 'basta-brand', name: 'Marque', files: ['Charte 2026'] }] },
]

function FigmaStep(): React.JSX.Element {
  const [picked, setPicked] = useState<string[]>(['basta-app', 'basta-bo'])
  return (
    <>
      <div className="mb-4 flex h-8 items-center gap-2 text-note text-muted-foreground">
        <StateIcon state="done" muted size={12} />
        Compte Figma connecté · theo@lesignobles.com · 2 équipes
        <span className="flex-1" />
        <span>Réglages › Comptes</span>
      </div>
      {FIGMA_TEAMS.map((t) => (
        <SettingsSection key={t.team} title={t.team}>
          <RowGroup>
            {t.projects.map((p) => (
              <label key={p.id} className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2">
                <Checkbox checked={picked.includes(p.id)} onCheckedChange={(c) => setPicked((l) => (c ? [...l, p.id] : l.filter((x) => x !== p.id)))} />
                <span className="min-w-0 flex-1">
                  <span className="block text-ui font-medium">{p.name}</span>
                  <span className="block truncate text-note text-muted-foreground">{p.files.join(' · ')}</span>
                </span>
                <span className="font-mono text-note text-muted-foreground">{p.files.length}</span>
              </label>
            ))}
          </RowGroup>
        </SettingsSection>
      ))}
      <RowGroup>
        <EmptyRow
          action={
            <Button variant="ghost" size="sm" className="h-7 gap-1 text-ui">
              <Plus className="size-3.5" /> Coller un lien…
            </Button>
          }
        >
          Un fichier hors de tes équipes ?
        </EmptyRow>
      </RowGroup>
    </>
  )
}

function ReadyStep({ mode, name, rows }: { mode: Mode; name: string; rows: FoundRow[] }): React.JSX.Element {
  const [trying, setTrying] = useState<'no' | 'running' | 'done'>('no')
  useEffect(() => {
    if (trying !== 'running') return
    const id = setTimeout(() => setTrying('done'), 2500)
    return () => clearTimeout(id)
  }, [trying])
  const line = (label: string, value: React.ReactNode, mono = false): React.JSX.Element => (
    <div className="flex min-h-9 items-center gap-3 px-3 py-1.5">
      <span className="w-[140px] shrink-0 text-note text-muted-foreground">{label}</span>
      <span className={cn('min-w-0 flex-1', mono ? 'font-mono text-note' : 'text-ui')}>{value}</span>
    </div>
  )
  return (
    <>
      <SettingsSection title={name}>
        <RowGroup>
          {line(
            'Sous-projets',
            <span className="flex flex-wrap items-center gap-3">
              {rows.map((r) => (
                <span key={r.path} className="flex items-center gap-1.5 font-mono text-note">
                  <StackLogo stack={r.stack} size={12} />
                  {r.path}
                </span>
              ))}
            </span>,
          )}
          {line('Workflow', 'superpowers, par défaut')}
          {line('Skills', <StateLabel state="pending" label="2 incluses · 1 à écrire" muted />)}
          {line('Connexions', <StateLabel state="error" label="3 · un secret en clair à corriger" />)}
          {line('Fiche', <StateLabel state="done" label="6 champs acceptés · contrôlée" muted />)}
          {line(
            'Essai',
            trying === 'no' ? (
              <span className="flex items-center gap-3">
                <span className="text-muted-foreground">Pas encore : il part à la première démo.</span>
                <Button variant="outline" size="sm" className="h-6 text-note" onClick={() => setTrying('running')}>
                  Essayer la fiche
                </Button>
              </span>
            ) : trying === 'running' ? (
              <StateLabel state="active" label="Lance l’app sur l’iPhone 16…" />
            ) : (
              <StateLabel state="done" label="Essayée : lancée, connectée, capture de l’accueil" />
            ),
          )}
          {line('Figma', 'Basta — App, Basta — Back-office · 4 fichiers')}
        </RowGroup>
      </SettingsSection>
      {mode === 'create' && (
        <RowGroup>
          <label className="flex min-h-11 items-center gap-3 px-3 py-2">
            <Checkbox defaultChecked />
            <span className="text-ui">
              Créer le dépôt privé <span className="font-mono text-note">Les-Ignobles/{name}</span> et y pousser le squelette
            </span>
          </label>
        </RowGroup>
      )}
    </>
  )
}
