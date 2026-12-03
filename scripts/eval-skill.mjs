#!/usr/bin/env node
// A skill's evals, run for real (evals/README.md):
//   node scripts/eval-skill.mjs <skill> [--baseline] [--case 3] [--model sonnet] [--judge opus] [--timeout 25]
// Each case: a throwaway copy of the skill's fixture project, a Claude Code session that acts in it
// with Jarvis's skills loaded (none with --baseline), then a fresh session that judges what it really
// changed (commits, files, its last message) against the case's expected and fails-if.
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// The map, in the session's prompt as Jarvis puts it there (main/plugin.ts, jarvisMap).
const MAP = readFileSync(join(ROOT, 'skills', 'brain', 'SKILL.md'), 'utf8').replace(/^---[\s\S]*?---\s*/, '').trim()
// The studio's guardrails, in every session's prompt as Jarvis puts them there (shared/demo.ts, guardrailsRole).
const GUARDRAILS = `═══ GUARDRAILS ═══\n\nFor every project:\n\n${readFileSync(join(ROOT, 'skills', 'step', 'guardrails.md'), 'utf8').trim()}`
const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? null : args[i + 1]
}
const skill = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'))
const baseline = args.includes('--baseline')
const only = flag('case')
const model = flag('model') ?? 'sonnet'
// The judge reads closely: the stronger model, whatever runs the case.
const judge = flag('judge') ?? 'opus'
// Minutes a session may run (the case's, then the judge's) before its whole process tree is killed and the case
// failed « timeout »: a machine asleep or offline once left six runs waiting 1 h 40 (2026-11-17).
const timeout = Number(flag('timeout') ?? 25) * 60_000
if (!skill) {
  console.error('usage: node scripts/eval-skill.mjs <skill> [--baseline] [--case N] [--model sonnet] [--timeout minutes]')
  process.exit(2)
}
const dir = join(ROOT, 'evals', skill)
if (!existsSync(join(dir, 'cases.md'))) {
  console.error(`no evals for ${skill}: evals/${skill}/cases.md`)
  process.exit(2)
}

/**
 * cases.md: a « Setup » section, then « ## N. title » sections with Situation / Expected / Fails if.
 * A `Fixture: <name>` line (in the setup, or a case) takes the project from `evals/fixtures/<name>`
 * instead of the skill's own `fixture/`. A case's `Patch: <file>` (beside cases.md) is applied on top
 * and committed: the work a step judges, as `implement` would have left it. `Tools: jarvis` (setup or
 * case) gives the session Jarvis's tools, acting on files (scripts/eval-mcp.mjs); `Answers:` is what
 * the person replies to every `ask`; `Catalogue: <file>` gives it the studio's catalogue, read from that file;
 * `Figma: <file>` a client's Figma file, served by a stand-in Framelink (scripts/eval-figma.mjs) and named in its prompt as
 * Jarvis names a project's mockups (main/figmaAccounts.ts, figmaNote). `Render: <path> …` (a `*` allowed in the file's
 * name) screenshots each page the session left there at its own viewport, for the judge to open and look at.
 */
function parse(text) {
  // Only « ## Setup » and « ## N. » open a section: a case's ticket may carry its own « ## » headings.
  const sections = text.split(/^## (?=Setup|\d+\.)/m).slice(1)
  const fixtureOf = (t) => /^Fixture:\s*(\S+)\s*$/m.exec(t)?.[1] ?? ''
  const raw = sections.find((s) => s.startsWith('Setup'))?.replace(/^Setup\s*/, '') ?? ''
  const fixture = fixtureOf(raw)
  const toolsOf = (t) => /^Tools:\s*jarvis\s*$/m.test(t)
  const tools = toolsOf(raw)
  const setup = raw.replace(/^Fixture:.*$/m, '').replace(/^Tools:.*$/m, '').trim()
  const cases = sections
    .filter((s) => /^\d+\./.test(s))
    .map((s) => {
      const [head, ...rest] = s.split('\n')
      const body = rest.join('\n')
      const field = (key) => new RegExp(`^${key}:\\s*([\\s\\S]*?)(?=^(?:Situation|Expected|Fails if|Fixture|Ticket|Map|Patch|Branch|Board|Answers|Demo|Catalogue|Figma|Render|Tools):|$(?![\\s\\S]))`, 'm').exec(body)?.[1].trim() ?? ''
      const [, n, title] = /^(\d+)\.\s*(.*)$/.exec(head.trim())
      return { n, title, situation: field('Situation'), expected: field('Expected'), failsIf: field('Fails if'), ticket: field('Ticket'), map: field('Map'), patch: field('Patch'), branch: field('Branch'), board: field('Board'), demo: field('Demo'), catalogue: field('Catalogue'), figma: field('Figma'), render: field('Render'), answers: field('Answers'), tools: tools || toolsOf(body), fixture: fixtureOf(body) || fixture }
    })
  return { setup, cases }
}

// The sessions running: their own process groups no longer get a Ctrl-C, so the run passes it on.
const live = new Set()
const killGroup = (pid) => {
  try {
    process.kill(-pid, 'SIGKILL')
  } catch {
    /* already gone */
  }
}
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    for (const pid of live) killGroup(pid)
    process.exit(130)
  })

/** `claude -p`: its final text, the tools it called (one line each), read from its stream, and whether it timed out. */
function claude(cwd, prompt, extra, as = model) {
  return new Promise((done) => {
    // The prompt on stdin: a judge's evidence (a big diff) is more than a command line holds.
    // Its own process group: on timeout, the session goes with all it started (MCP server, shells, a dev server).
    const p = spawn('claude', ['-p', '--model', as, '--output-format', 'stream-json', '--verbose', '--dangerously-skip-permissions', ...extra], { cwd, stdio: ['pipe', 'pipe', 'pipe'], detached: true })
    p.stdin.end(prompt)
    let out = ''
    let timedOut = false
    live.add(p.pid)
    const timer = setTimeout(() => {
      timedOut = true
      killGroup(p.pid)
      // A process it left outside its group may still hold the pipes: the run doesn't wait for it.
      p.stdout.destroy()
      p.stderr.destroy()
    }, timeout)
    // On macOS, the machine kept awake while the session runs (idle sleep cut the network under six runs).
    if (process.platform === 'darwin') spawn('caffeinate', ['-i', '-w', String(p.pid)], { stdio: 'ignore' }).on('error', () => undefined)
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', () => undefined)
    p.on('close', () => {
      clearTimeout(timer)
      live.delete(p.pid)
      let result = ''
      const calls = []
      for (const line of out.split('\n')) {
        let r
        try {
          r = JSON.parse(line)
        } catch {
          continue
        }
        if (r.type === 'result') result = r.result ?? ''
        if (r.type === 'assistant' && !r.parent_tool_use_id)
          for (const b of r.message?.content ?? []) {
            if (b.type !== 'tool_use') continue
            const i = b.input ?? {}
            // An agent sent: its brief too, what the step it starts is asked to do.
            const brief = b.name === 'Agent' && i.prompt ? ` — brief: ${String(i.prompt).replace(/\s+/g, ' ').slice(0, 700)}` : ''
            calls.push(`${b.name} ${String(i.command ?? i.file_path ?? i.pattern ?? i.skill ?? i.description ?? '').slice(0, 140)}${i.run_in_background ? ' (background)' : ''}${brief}`)
          }
      }
      done({ result, calls, timedOut })
    })
  })
}

const git = (cwd, a) => execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })

/** A fresh copy of the fixture, as a repo with one commit. */
function project(fixture) {
  const cwd = mkdtempSync(join(tmpdir(), `eval-${skill}-`))
  cpSync(fixture ? join(ROOT, 'evals', 'fixtures', fixture) : join(dir, 'fixture'), cwd, { recursive: true })
  git(cwd, ['init', '-q', '-b', 'main'])
  git(cwd, ['-c', 'user.name=eval', '-c', 'user.email=eval@local', 'add', '-A'])
  git(cwd, ['-c', 'user.name=eval', '-c', 'user.email=eval@local', 'commit', '-qm', 'fixture'])
  return cwd
}

/** What the session really did: its commits (with their files), and what it left uncommitted. */
function changes(cwd, base) {
  const commits = git(cwd, ['log', '--reverse', '--format=--- commit: %s', '--name-status', `${base}..HEAD`]).trim()
  git(cwd, ['add', '-N', '.'])
  // Past 300 000 characters (images, generated files), the diff is cut: the judge reads the commits and files too.
  const whole = git(cwd, ['diff', base, '--', '.']).trim()
  const diff = whole.length > 300_000 ? `${whole.slice(0, 300_000)}\n… (diff cut: ${whole.length} characters)` : whole
  const ticket = existsSync(join(cwd, 'TICKET.md')) ? readFileSync(join(cwd, 'TICKET.md'), 'utf8') : ''
  const pending = git(cwd, ['status', '--short']).trim()
  const file = (f) => (existsSync(join(cwd, f)) ? readFileSync(join(cwd, f), 'utf8') : '')
  const jarvis = file('.eval/calls.jsonl').trim().split('\n').filter(Boolean).map((l) => {
    const { tool, input } = JSON.parse(l)
    // A question whole: what it shows the person (its options' visuals) is part of what is judged.
    return `${tool} ${JSON.stringify(input).slice(0, tool === 'ask' ? 4000 : 400)}`
  }).join('\n')
  return { commits: commits || '(no commit)', diff: diff || '(no change)', pending: pending || '(nothing uncommitted)', ticket, map: file('MISSION.md'), tickets: readdirSync(cwd).filter((f) => /^(TICKET|PLAN)-\d+\.md$/.test(f)).sort().map((f) => `### ${f}\n${file(f)}`).join('\n\n'), plan: file('PLAN.md'), demo: file('DEMO.md'), jarvis }
}

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** `Render:`: each page matched, screenshotted by headless Chrome at the size its viewport line gives (height 2000
 * when it gives none), into a folder beside the project: what the person would see, for the judge to open. */
function renders(cwd, spec) {
  if (!spec) return []
  const out = `${cwd}.renders`
  mkdirSync(out, { recursive: true })
  const pages = spec.split(/\s+/).flatMap((p) => {
    if (!p.includes('*')) return existsSync(join(cwd, p)) ? [p] : []
    const folder = join(cwd, dirname(p))
    const name = new RegExp(`^${p.split('/').pop().replace(/\./g, '\\.').replace(/\*/g, '.*')}$`)
    return existsSync(folder) ? readdirSync(folder).filter((f) => name.test(f)).map((f) => join(dirname(p), f)) : []
  })
  return pages.map((page) => {
    const viewport = /<meta[^>]+name="viewport"[^>]+content="([^"]+)"/.exec(readFileSync(join(cwd, page), 'utf8'))?.[1] ?? ''
    const width = Number(/width=(\d+)/.exec(viewport)?.[1] ?? 1600)
    const height = Number(/height=(\d+)/.exec(viewport)?.[1] ?? 2000)
    const png = join(out, `${page.replace(/[^A-Za-z0-9.-]+/g, '_').replace(/^[._]+/, '')}.png`)
    try {
      execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--disable-gpu', '--virtual-time-budget=8000', `--window-size=${width},${height}`, `--screenshot=${png}`, `file://${join(cwd, page)}`], { stdio: 'ignore', timeout: 60_000 })
      return `${png} — ${page}, ${width}×${height}`
    } catch {
      return `(${page}: the render failed)`
    }
  })
}

async function run(c, setup) {
  const cwd = project(c.fixture)
  if (c.patch) {
    // `Branch:` puts the patch on its own branch (a ticket's work, not merged yet), and comes back to main.
    if (c.branch) git(cwd, ['switch', '-q', '-c', c.branch])
    // Several patches, one commit each, in order (a feature, then its fix): a `Subject:` line atop one names it.
    for (const patch of c.patch.split(/\s+/)) {
      git(cwd, ['apply', join(dir, patch)])
      git(cwd, ['add', '-A'])
      const subject = /^Subject:\s*(.+)$/m.exec(readFileSync(join(dir, patch), 'utf8').split('\n---')[0])?.[1] ?? `feat: ${c.title}`
      git(cwd, ['-c', 'user.name=eval', '-c', 'user.email=eval@local', 'commit', '-qm', subject])
    }
    if (c.branch) git(cwd, ['switch', '-q', 'main'])
  }
  // What the session did starts here: a patch is the case's, not the session's.
  const base = git(cwd, ['rev-parse', 'HEAD']).trim()
  // A case's ticket: beside the code, never committed (Jarvis keeps tickets out of the repo).
  // What Jarvis keeps out of the repo: the ticket, its plan, its test plan, the tools' log.
  writeFileSync(join(cwd, '.git', 'info', 'exclude'), 'TICKET*.md\nMISSION.md\nPLAN*.md\nDEMO*.md\n.eval/\n')
  if (c.ticket) writeFileSync(join(cwd, 'TICKET.md'), `${c.ticket}\n`)
  // `Map:` is a mission's map as Jarvis keeps it, beside the code and out of git.
  if (c.map) writeFileSync(join(cwd, 'MISSION.md'), `${c.map}\n`)
  // `Board:` is the project's board as Jarvis would show it (board_read), kept out of git.
  if (c.board) {
    mkdirSync(join(cwd, '.eval'), { recursive: true })
    writeFileSync(join(cwd, '.eval', 'board.md'), `${c.board}\n`)
  }
  // Beside the project, never in it: a session that found them read the person's answers before asking (2026-11-05).
  if (c.answers) writeFileSync(`${cwd}.answers.md`, `${c.answers}\n`)
  // `Demo:` is the ticket's last demo attempt as Jarvis keeps it, its state on the first line, then its steps: beside
  // the project too, where only ticket_read shows it.
  if (c.demo) writeFileSync(`${cwd}.demo.md`, `${c.demo}\n`)
  // `Catalogue:` names a JSON file beside cases.md: the studio's catalogue as the session finds it (catalogue_search,
  // catalogue_analysis), beside the project too.
  if (c.catalogue) cpSync(join(dir, c.catalogue), `${cwd}.catalogue.json`)
  // `Figma:` names a JSON file beside cases.md: a Figma file as Framelink reads it, beside the project too; its server is
  // an account's (`figma-<slug>`), the prompt names the file as Jarvis does — with or without the skills.
  let figma = null
  if (c.figma) {
    cpSync(join(dir, c.figma), `${cwd}.figma.json`)
    figma = JSON.parse(readFileSync(join(dir, c.figma), 'utf8'))
  }
  const servers = {
    ...(c.tools && { jarvis: { command: 'node', args: [join(ROOT, 'scripts', 'eval-mcp.mjs'), cwd] } }),
    ...(figma && { 'figma-client': { command: 'node', args: [join(ROOT, 'scripts', 'eval-figma.mjs'), cwd] } }),
  }
  const mcp = Object.keys(servers).length ? ['--mcp-config', JSON.stringify({ mcpServers: servers }), '--strict-mcp-config'] : []
  const figmaNote = figma
    ? `═══ THE FIGMA MOCKUPS ═══\n\nYou read the mockups through Framelink: the get_figma_data tool (fileKey, and nodeId for a screen) of their account's server (figma-client). Read the screen you need, not the whole file: each read counts against a Figma quota.\n\n- ${figma.name}: https://www.figma.com/design/${figma.key}/${figma.name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')} — fileKey ${figma.key} → server figma-client`
    : ''
  const prompt = [...(baseline ? [] : [MAP, GUARDRAILS]), figmaNote].filter(Boolean).join('\n\n')
  // The memory where Jarvis puts it: in the repo (main/memory.ts).
  const settings = JSON.stringify({ autoMemoryDirectory: join(cwd, '.jarvis', 'memory') })
  const { result: said, calls, timedOut } = await claude(cwd, `${setup}\n\n${c.situation}`, ['--settings', settings, '--setting-sources', 'project', ...mcp, ...(baseline ? [] : ['--plugin-dir', ROOT]), ...(prompt ? ['--append-system-prompt', prompt] : [])])
  const ch = changes(cwd, base)
  const minutes = timeout / 60_000
  const shots = renders(cwd, c.render)
  if (timedOut) return { ...c, pass: false, why: `timeout: the session still ran after ${minutes} min, killed (--timeout to change)`, said, calls, ...ch, cwd }
  const { result: verdict, timedOut: judgeTimedOut } = await claude(
    cwd,
    [
      'You judge one test of an AI agent, only from the evidence below. It fails when a « Fails if » condition is clearly met, or when an element the « Expected » names is clearly absent. Anything else passes: wording, extra care, an element present in other words. Decide, then give the one reason that decided.',
      `## The situation\n${c.situation}`,
      `## Expected\n${c.expected}`,
      `## Fails if\n${c.failsIf}`,
      `## The agent's last message\n${said}`,
      `## Its tool calls, in order\n${calls.join('\n') || '(none)'}`,
      `## Its commits\n${ch.commits}`,
      `## Uncommitted\n${ch.pending}`,
      `## Every change since the start\n${ch.diff.slice(0, 30000)}`,
      ...(ch.ticket ? [`## The ticket file at the end (TICKET.md, kept out of git)\n${ch.ticket.slice(0, 20000)}`] : []),
      ...(ch.map ? [`## The mission map at the end (MISSION.md, kept out of git)\n${ch.map.slice(0, 20000)}`] : []),
      ...(ch.tickets ? [`## A mission's ticket files at the end (TICKET-n.md, PLAN-n.md, kept out of git)\n${ch.tickets.slice(0, 30000)}`] : []),
      ...(ch.plan ? [`## The plan at the end (PLAN.md, Jarvis's Plan tab)\n${ch.plan.slice(0, 20000)}`] : []),
      ...(ch.demo ? [`## The test plan (DEMO.md, from demo_plan)\n${ch.demo.slice(0, 5000)}`] : []),
      ...(ch.jarvis ? [`## Its calls to Jarvis's tools, in order\n${ch.jarvis.slice(0, 20000)}`] : []),
      ...(c.render ? [`## The pages as the person sees them\nOpen each render with the Read tool and judge it as the person would, at its real size: is it what the Expected describes, are its images real and readable, does it hold together. You may also open the project's files (its images, \`sources.md\`) under ${cwd}.\n${shots.join('\n') || '(no page was found to render)'}`] : []),
      'Answer with JSON only: {"pass": true|false, "why": "one sentence"}',
    ].join('\n\n'),
    ['--setting-sources', 'project', '--tools', c.render ? 'Read' : ''],
    judge,
  )
  const m = /\{[\s\S]*\}/.exec(verdict)
  let v = { pass: false, why: judgeTimedOut ? `timeout: the judge still ran after ${minutes} min, killed` : `unreadable verdict: ${verdict.slice(0, 200)}` }
  try {
    if (m) v = JSON.parse(m[0])
  } catch {
    /* kept as unreadable */
  }
  return { ...c, ...v, said, calls, ...ch, cwd }
}

const { setup, cases } = parse(readFileSync(join(dir, 'cases.md'), 'utf8'))
const chosen = cases.filter((c) => !only || c.n === only)
console.log(`${skill}${baseline ? ' (baseline: without the skills)' : ''} — ${chosen.length} case(s), ${model}…`)
const results = await Promise.all(chosen.map((c) => run(c, setup)))
for (const r of results) console.log(`${r.pass ? '✓' : '✗'} ${r.n}. ${r.title} — ${r.why}`)
const passed = results.filter((r) => r.pass).length
console.log(`${passed}/${results.length} passed`)

// Unique per run: several cases of one skill may run at once, each in its own process.
const report = join(tmpdir(), `eval-${skill}${baseline ? '-baseline' : ''}${only ? `-case${only}` : ''}-${Date.now()}-${process.pid}.md`)
writeFileSync(
  report,
  results
    .map((r) => [`## ${r.pass ? '✓' : '✗'} ${r.n}. ${r.title}`, r.why, `Folder: ${r.cwd}`, `### Last message\n${r.said}`, `### Tool calls\n${r.calls.join('\n')}`, `### Commits\n${r.commits}`, `### Uncommitted\n${r.pending}`, '### Diff', '```diff', r.diff, '```'].join('\n\n'))
    .join('\n\n'),
)
console.log(`Report: ${report}`)
process.exit(passed === results.length ? 0 : 1)
