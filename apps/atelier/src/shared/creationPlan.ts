import { t } from './i18n/index.js'
import { isFigmaLink } from './figma.js'
import { MANIFEST_PARTS, parseKey, serverOf, tokenVarsOf, type Decision, type ProjectField } from './creation.js'

/**
 * Creating the project for real (ticket 16): the exact list of steps read from
 * the draft, and the files Jarvis writes along the way. Pure: the main process
 * runs the steps (src/main/creationRun.ts), the confirmation dialog shows them
 * — the same list, so what you validate is what runs.
 *
 * Order: the folder and its git, each part by its stack's official command
 * (versions pinned, git and install skipped: .scratch/onboarding/issues/04),
 * the pnpm workspace, one install, the manifest, `.mcp.json`, the first
 * commit, the GitHub repo, then Jarvis itself (the project, its first tickets).
 */

export type StepKind = 'folder' | 'mkdir' | 'run' | 'workspace' | 'manifest' | 'mcp' | 'declare' | 'tickets'

export type PlanStep = {
  /** unique within a plan: folder, git-init, part:<id>, mkdir:<path>, workspace, install, manifest, mcp, git-add, commit, github, declare, tickets */
  id: string
  kind: StepKind
  /** what it does, in words */
  label: string
  /** what runs, as shown and validated */
  command: string
  /** `run`: the program and its arguments, run without a shell */
  argv: string[]
  /** relative to the project folder */
  cwd: string
  /** `mkdir`: the folder; `workspace`: the JS parts; `manifest`: every part's folder */
  paths: string[]
  /** `mkdir`: leave a `.gitkeep` so the empty folder reaches the repo */
  keep?: boolean
  /** listed, not run: the GitHub repo when you unchecked it */
  skipped?: boolean
}

/** What only you can do: an account, an online project, a token. A box to check. */
export type Todo = { id: string; label: string; command: string }

/** A step of a run, as the database keeps it and the screen shows it. */
export type CreationStepRow = PlanStep & {
  position: number
  state: 'todo' | 'running' | 'done' | 'failed' | 'skipped'
  code: number | null
  output: string
  started_at: string | null
  ended_at: string | null
}

export type CreationTodoRow = Todo & { done: boolean }

export type Plan = {
  /** the project's folder, `~` expanded when a home is given */
  root: string
  steps: PlanStep[]
  todos: Todo[]
  /** what the draft lacks before anything can run: name, location, organisation */
  missing: ProjectField[]
}

const JS_STACKS = new Set(['Next.js', 'NestJS', 'Nuxt', 'Expo', 'React Native', 'AdonisJS', 'Node.js', 'TypeScript'])

const byPosition = (a: Decision, b: Decision): number => a.position - b.position

/** A command line as a shell would read it: arguments quoted only when they must be. */
export const shown = (argv: string[]): string =>
  argv.map((a) => (/^[\w@%+=:,./~-]+$/.test(a) ? a : JSON.stringify(a))).join(' ')

/** The draft's parts, in order: id, folder, label, stack, architecture and its why. */
export function partsOf(decisions: Decision[]): { id: string; folder: string; label: string; stack: string; architecture: string; why: string }[] {
  const value = (key: string): Decision | undefined => decisions.find((x) => x.key === key)
  return decisions
    .filter((x) => parseKey(x.key)?.kind === 'part')
    .sort(byPosition)
    .map((p) => {
      const id = (parseKey(p.key) as { part: string }).part
      const arch = value(`part.${id}.architecture`)
      return { id, folder: p.value, label: p.label, stack: value(`part.${id}.stack`)?.value ?? '', architecture: arch?.value ?? '', why: arch?.why ?? '' }
    })
}

const isToDesign = (architecture: string): boolean => /^à concevoir\.?$/i.test(architecture.trim())

/**
 * The plan, read from the draft. `github: false` keeps the repo step in the
 * list, skipped: nothing is hidden. `env` says which token variables are set.
 */
export function planOf(decisions: Decision[], opts: { github: boolean; home?: string; env?: Record<string, boolean> }): Plan {
  const field = (f: ProjectField): string => decisions.find((x) => x.key === `project.${f}`)?.value.trim() ?? ''
  const name = field('name')
  const location = field('location')
  const org = field('org')
  const missing: ProjectField[] = (['name', 'location', ...(opts.github ? (['org'] as const) : [])] as ProjectField[]).filter((f) => !field(f))
  const root = opts.home && location.startsWith('~/') ? `${opts.home.replace(/\/+$/, '')}/${location.slice(2)}` : location

  const steps: PlanStep[] = []
  const todos: Todo[] = []
  const step = (s: Omit<PlanStep, 'cwd' | 'paths' | 'argv'> & Partial<Pick<PlanStep, 'cwd' | 'paths' | 'argv'>>): void => {
    steps.push({ cwd: '.', paths: [], argv: [], ...s })
  }
  const run = (id: string, label: string, argv: string[], more: Partial<PlanStep> = {}): void =>
    step({ id, kind: 'run', label, command: shown(argv), argv, ...more })
  const mkdir = (path: string, label: string, keep: boolean): void =>
    step({
      id: `mkdir:${path}`,
      kind: 'mkdir',
      label,
      command: keep ? `mkdir -p ${path} && touch ${path}/.gitkeep` : `mkdir -p ${path}`,
      paths: [path],
      keep,
    })

  step({ id: 'folder', kind: 'folder', label: t('creation.plan.folder'), command: `mkdir -p ${location || t('creation.commands.location')}` })
  run('git-init', t('creation.plan.gitInit'), ['git', 'init'])

  const parts = partsOf(decisions)
  const jsFolders: string[] = []
  // The scaffolders refuse a folder whose parent doesn't exist yet
  // (create-next-app: « The application path is not writable »): the
  // parent is made first, once.
  const parents = new Set<string>()
  const parentOf = (folder: string): void => {
    const parent = folder.split('/').slice(0, -1).join('/')
    if (!parent || parents.has(parent) || steps.some((x) => x.id === `mkdir:${parent}`)) return
    parents.add(parent)
    mkdir(parent, t('creation.plan.mkdir', { path: parent }), false)
  }
  const hasFlutter = parts.some((p) => p.stack === 'Flutter')
  for (const p of parts) {
    const label = t('creation.plan.part', { part: p.label || p.id, stack: p.stack || '—' })
    if (JS_STACKS.has(p.stack)) jsFolders.push(p.folder)
    if (['Next.js', 'Flutter', 'NestJS', 'Expo'].includes(p.stack)) parentOf(p.folder)
    if (p.stack === 'Next.js')
      run(`part:${p.id}`, label, [
        'npx', '--yes', 'create-next-app@16', p.folder,
        '--yes', '--ts', '--tailwind', '--eslint', '--app', '--src-dir', '--use-pnpm', '--skip-install', '--disable-git',
      ])
    else if (p.stack === 'Flutter')
      run(`part:${p.id}`, label, [
        // The app's bundle id starts with the GitHub organisation chosen for its repo.
        'flutter', 'create', '--org', `com.${org.toLowerCase().replace(/[^a-z0-9]/g, '') || 'example'}`, '--project-name', p.id.replace(/-/g, '_'),
        '--platforms', 'ios,android', '--empty', '--no-pub', p.folder,
      ])
    else if (p.stack === 'NestJS')
      // The 12 crashes on Node 22.14 (ERR_REQUIRE_CYCLE_MODULE): pinned to 11.
      run(`part:${p.id}`, label, [
        'npx', '--yes', '@nestjs/cli@11', 'new', p.id, '--directory', p.folder,
        '--package-manager', 'pnpm', '--skip-install', '--skip-git', '--strict',
      ])
    else if (p.stack === 'Expo')
      run(`part:${p.id}`, label, ['npx', '--yes', 'create-expo-app@3', p.folder, '--template', 'blank-typescript', '--no-install'])
    else if (p.stack === 'Supabase') {
      // `supabase init` makes a `supabase/` folder in its workdir.
      const segments = p.folder.split('/')
      const workdir = segments.at(-1) === 'supabase' ? segments.slice(0, -1).join('/') : p.folder
      if (workdir && workdir !== '.') {
        mkdir(workdir, t('creation.plan.mkdir', { path: workdir }), false)
        run(`part:${p.id}`, label, ['supabase', 'init', '--workdir', workdir])
      } else run(`part:${p.id}`, label, ['supabase', 'init'])
      todos.push({ id: `supabase:${p.id}`, label: t('creation.todo.supabase'), command: 'supabase login && supabase link' })
    } else if (p.stack === 'Firebase') {
      // `firebase init` stays interactive: the folder, and a box for you.
      if (p.folder !== '.') mkdir(p.folder, label, true)
      todos.push({ id: `firebase:${p.id}`, label: t('creation.todo.firebase', { folder: p.folder }), command: `cd ${p.folder} && firebase init` })
      if (hasFlutter) todos.push({ id: `flutterfire:${p.id}`, label: t('creation.todo.flutterfire'), command: 'flutterfire configure' })
    } else if (p.folder !== '.') mkdir(p.folder, label, true)
  }

  const workspace = jsFolders.filter((f) => f !== '.')
  if (workspace.length > 0)
    step({
      id: 'workspace',
      kind: 'workspace',
      label: t('creation.plan.workspace'),
      command: t('creation.plan.workspaceCommand', { folders: workspace.join(', ') }),
      paths: workspace,
    })
  // pnpm is not always on the machine (nvm keeps it per Node version): npx
  // fetches the pinned one if it is missing.
  if (jsFolders.length > 0) run('install', t('creation.plan.install'), ['npx', '--yes', 'pnpm@10', 'install'])

  step({
    id: 'manifest',
    kind: 'manifest',
    label: t('creation.plan.manifest'),
    command: t('creation.plan.manifestCommand'),
    paths: parts.map((p) => p.folder),
  })

  const servers = decisions.filter((x) => parseKey(x.key)?.kind === 'mcp').sort(byPosition).map(serverOf).filter((x) => x !== null)
  const configured = servers.filter((x) => x.config)
  if (configured.length > 0)
    step({ id: 'mcp', kind: 'mcp', label: t('creation.plan.mcp'), command: t('creation.commands.mcp', { servers: configured.map((x) => x.name).join(', ') }) })
  for (const x of servers.filter((x) => !x.config))
    todos.push({ id: `mcp:${x.name}`, label: t('creation.todo.mcp', { name: x.name }), command: x.source })
  for (const v of tokenVarsOf(decisions).filter((v) => !opts.env?.[v]))
    todos.push({ id: `token:${v}`, label: t('creation.todo.token', { name: v }), command: `export ${v}=…` })

  run('git-add', t('creation.plan.gitAdd'), ['git', 'add', '-A'])
  run('commit', t('creation.plan.commit'), ['git', 'commit', '-m', 'Squelette'])
  const repo = `${org || t('creation.commands.org')}/${name || t('creation.commands.name')}`
  const visibility = field('visibility') === 'public' ? '--public' : '--private'
  run('github', t('creation.plan.github', { repo }), ['gh', 'repo', 'create', repo, visibility, '--source=.', '--remote=origin', '--push'], {
    skipped: !opts.github,
  })
  if (!opts.github)
    todos.push({ id: 'github', label: t('creation.todo.github'), command: shown(['gh', 'repo', 'create', repo, visibility, '--source=.', '--remote=origin', '--push']) })

  const folders = decisions.filter((x) => parseKey(x.key)?.kind === 'figma' && x.key !== 'figma.none' && !isFigmaLink(x.value))
  for (const f of folders) todos.push({ id: `figma:${f.key.slice(6)}`, label: t('creation.todo.figmaFolder', { name: f.label || f.value }), command: f.value })

  step({ id: 'declare', kind: 'declare', label: t('creation.plan.declare'), command: t('creation.plan.declareCommand') })
  if (parts.length > 0)
    step({ id: 'tickets', kind: 'tickets', label: t('creation.plan.tickets'), command: t('creation.plan.ticketsCommand', { count: parts.length }) })
  todos.push({ id: 'sheet', label: t('creation.todo.sheet'), command: '' })

  return { root, steps, todos, missing }
}

// ── The files Jarvis writes ───────────────────────────────────────────────

/** Headings one level deeper per `by`: a part's own AGENTS.md folded under its section. */
const demote = (text: string, by: number): string =>
  text.replace(/^(#{1,6}) /gm, (_m, h: string) => `${'#'.repeat(Math.min(6, h.length + by))} `)

/**
 * The manifest, in the repo (.scratch/onboarding/issues/15): `AGENTS.md` at
 * the root, in four parts. Structure lists the parts; what a scaffold left in
 * a part's own `AGENTS.md` (Next.js 16 does) is folded under it, so there is
 * one manifest.
 */
export function manifestOf(decisions: Decision[], nested: Record<string, string> = {}): string {
  const value = (key: string): string => decisions.find((x) => x.key === key)?.value.trim() ?? ''
  const name = value('project.name') || t('creation.commands.name')
  const out: string[] = [`# ${name}`, '']
  const section = (part: (typeof MANIFEST_PARTS)[number]): void => {
    out.push(`## ${t(`creation.field.${part}`)}`, '')
    const text = value(`manifest.${part}`)
    if (text) out.push(text, '')
    if (part === 'structure') {
      const parts = partsOf(decisions)
      for (const p of parts)
        out.push(`- \`${p.folder}\` — ${[p.label || p.id, p.stack, p.architecture].filter(Boolean).join(' · ')}`)
      if (parts.length > 0) out.push('')
      for (const p of parts) {
        const own = nested[p.folder]?.trim()
        if (!own) continue
        out.push(`### \`${p.folder}\``, '', t('creation.manifest.folded', { folder: p.folder }), '', demote(own, 2), '')
      }
    }
    if (part === 'choices') {
      const choices = decisions.filter((x) => parseKey(x.key)?.kind === 'choice').sort(byPosition)
      for (const c of choices) out.push(`- **${c.label || c.key.slice(7)}** : ${c.value}${c.why ? ` — ${c.why}` : ''}`)
      if (choices.length > 0) out.push('')
    }
    if (out.at(-1) === '' && out.at(-2) === `## ${t(`creation.field.${part}`)}`) out.push(t('creation.manifest.toWrite'), '')
  }
  for (const part of MANIFEST_PARTS) section(part)
  return `${out.join('\n').trimEnd()}\n`
}

/** The MCP servers the draft configured, as `.mcp.json` holds them. */
export function mcpServersOf(decisions: Decision[]): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {}
  for (const d of [...decisions].sort(byPosition)) {
    const s = serverOf(d)
    if (s?.config) out[s.name] = s.config
  }
  return out
}

/**
 * The root `pnpm-workspace.yaml`: the JS parts, plus what a scaffold put in
 * its own (Next.js 16 leaves one with `ignoredBuiltDependencies`), merged — a
 * nested one would make its app a workspace of its own.
 */
export function workspaceOf(folders: string[], nested: string[] = []): string {
  const lists = new Map<string, string[]>([['packages', [...folders]]])
  const scalars = new Map<string, string>()
  for (const text of nested) {
    let current: string | null = null
    for (const line of text.split('\n')) {
      const key = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line)
      const item = /^\s+-\s+(.+?)\s*$/.exec(line)
      if (key) {
        current = key[2].trim() === '' ? key[1] : null
        if (key[2].trim() !== '' && key[1] !== 'packages') scalars.set(key[1], key[2].trim())
        else if (current && current !== 'packages' && !lists.has(current)) lists.set(current, [])
      } else if (item && current && current !== 'packages') {
        const l = lists.get(current)!
        const v = item[1].replace(/^['"]|['"]$/g, '')
        if (!l.includes(v)) l.push(v)
      }
    }
  }
  const out: string[] = []
  for (const [k, l] of lists) out.push(`${k}:`, ...l.map((v) => `  - ${v}`))
  for (const [k, v] of scalars) out.push(`${k}: ${v}`)
  return `${out.join('\n')}\n`
}

// ── After: the proofs and the first tickets ───────────────────────────────

/** The commit's short id in `git commit`'s output: `[main (root-commit) 1a2b3c4] Squelette`. */
export const commitOf = (output: string): string => /^\[[^\]]*?\b([0-9a-f]{7,40})\]/m.exec(output)?.[1] ?? ''

/** The repo's address in `gh repo create`'s output. */
export const repoUrlOf = (output: string): string => /https:\/\/github\.com\/[\w.-]+\/[\w.-]+/.exec(output)?.[0] ?? ''

/**
 * What shows each decision now exists, by key; a decision without one stays as
 * it was (the GitHub repo when skipped, a server without configuration).
 */
export function proofsOf(
  decisions: Decision[],
  ctx: { root: string; commit: string; repoUrl: string; steps: Record<string, string>; tickets: Record<string, string>; figma: string[] },
): Record<string, string> {
  const out: Record<string, string> = {}
  const commit = ctx.commit ? t('creation.proof.commit', { commit: ctx.commit }) : ''
  const inRepo = (file: string): string => [file, commit].filter(Boolean).join(' · ')
  for (const d of decisions) {
    const k = parseKey(d.key)
    if (!k) continue
    let proof = ''
    if (k.kind === 'project') {
      if (k.field === 'name' || k.field === 'location') proof = ctx.root
      else if (k.field === 'org' || k.field === 'visibility') proof = ctx.repoUrl
      else proof = t('creation.proof.workflow')
    } else if (k.kind === 'part' || k.kind === 'stack') proof = ctx.steps[`part:${k.part}`] ?? ''
    else if (k.kind === 'architecture') proof = ctx.tickets[k.part] ? t('creation.proof.ticket', { title: ctx.tickets[k.part] }) : ''
    else if (k.kind === 'choice' || k.kind === 'manifest') proof = inRepo('AGENTS.md')
    else if (k.kind === 'mcp') proof = serverOf(d)?.config ? inRepo('.mcp.json') : ''
    else if (k.kind === 'figma') proof = k.id === 'none' ? '' : ctx.figma.includes(d.key) ? t('creation.proof.figma') : ''
    if (proof) out[d.key] = proof
  }
  return out
}

/** A step's proof: the command and its exit code. */
export const stepProof = (command: string, code: number): string => `${command} → ${code}`

/**
 * One first ticket per part: lay down its architecture, or design it when it
 * was left « À concevoir ». Its body is for the agent that will take it.
 */
export function firstTicketsOf(decisions: Decision[]): { part: string; title: string; body: string }[] {
  return partsOf(decisions).map((p) => {
    const where = p.folder === '.' ? p.label || p.id : p.folder
    const toDesign = isToDesign(p.architecture)
    const short = p.architecture.length > 60 ? `${p.architecture.slice(0, 59)}…` : p.architecture
    const title = toDesign
      ? t('creation.ticket.design', { folder: where })
      : t('creation.ticket.lay', { folder: where, architecture: short || p.stack || p.label || p.id })
    const body = [
      `# ${title}`,
      '',
      t('creation.ticket.context', { part: p.label || p.id, folder: p.folder, stack: p.stack || '—' }),
      '',
      toDesign
        ? t('creation.ticket.designBody')
        : t('creation.ticket.layBody', { architecture: p.architecture || p.stack || '—' }) + (p.why ? ` ${p.why}` : ''),
      '',
      t('creation.ticket.manifest'),
      '',
    ].join('\n')
    return { part: p.id, title, body }
  })
}
