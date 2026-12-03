/**
 * Whether Jarvis's skills, references, agents and flows follow their kind's template
 * (`.claude/skills/writing-skills/`): what a test can check of the writing standard, so it holds every time.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

export type Kind = 'workflow' | 'step' | 'know-how' | 'unknown'

const ALLOWED_KEYS = ['name', 'description', 'metadata', 'license', 'disable-model-invocation', 'user-invocable']
const MAX_WORDS: Record<Kind, number> = { workflow: 500, step: 800, 'know-how': 500, unknown: 800 }
const HEADINGS: Record<Kind, string[]> = {
  workflow: ['## The flow', "## What doesn't bend", '## Done when'],
  step: ['## Handing back'],
  'know-how': [],
  unknown: [],
}
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/

function split(text: string): { front: Record<string, unknown> | null; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text)
  if (!m) return { front: null, body: text }
  try {
    return { front: (parse(m[1]) ?? {}) as Record<string, unknown>, body: text.slice(m[0].length) }
  } catch {
    return { front: null, body: text.slice(m[0].length) }
  }
}

const words = (s: string): number => s.split(/\s+/).filter(Boolean).length

/** The relative files a markdown text points to: `[x](y.md)`. */
const links = (body: string): string[] => [...body.matchAll(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g)].map((m) => m[1].split('#')[0]).filter(Boolean)

/** A skill's kind: a flow.yaml beside it makes a workflow; otherwise what its metadata declares. */
export function kindOf(dir: string, front: Record<string, unknown> | null): Kind {
  if (existsSync(join(dir, 'flow.yaml'))) return 'workflow'
  const k = (front?.metadata as Record<string, unknown> | undefined)?.kind
  return k === 'step' || k === 'know-how' ? k : 'unknown'
}

/** Every departure from the standard, keyed by file (relative to the repo), each a short sentence. */
export function conformance(root: string): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  const add = (file: string, what: string): void => void (out[file] ??= []).push(what)
  const skillsDir = join(root, 'skills')
  const skills = readdirSync(skillsDir).filter((n) => existsSync(join(skillsDir, n, 'SKILL.md')))
  const agentsDir = join(root, 'agents')
  const agents = readdirSync(agentsDir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3))

  for (const name of skills) {
    const dir = join(skillsDir, name)
    const file = `skills/${name}/SKILL.md`
    const { front, body } = split(readFileSync(join(dir, 'SKILL.md'), 'utf8'))
    if (!front) {
      add(file, 'no readable frontmatter')
      continue
    }
    for (const k of Object.keys(front)) if (!ALLOWED_KEYS.includes(k)) add(file, `frontmatter key « ${k} » not allowed`)
    if (front.name !== name || !NAME.test(name)) add(file, 'name is not its folder')
    const d = typeof front.description === 'string' ? front.description : ''
    if (!d || d.length > 1024 || /[<>]/.test(d)) add(file, 'description empty, too long or with < >')
    else if (!d.startsWith('Use when')) add(file, 'description does not start with « Use when »')
    const kind = kindOf(dir, front)
    if (kind === 'unknown') add(file, 'kind unknown: a flow.yaml, or metadata.kind step | know-how')
    if (words(body) > MAX_WORDS[kind]) add(file, `over ${MAX_WORDS[kind]} words for its kind`)
    for (const h of HEADINGS[kind]) if (!body.includes(h)) add(file, `missing « ${h} »`)
    if (kind === 'step' || kind === 'workflow')
      for (const section of body.split(/\n(?=## \d+\.)/).slice(1)) {
        const title = section.split('\n')[0]
        if (!/Done when/.test(section.split(/\n## (?!\d)/)[0])) add(file, `« ${title} » has no « Done when »`)
      }
    if (kind === 'know-how' && !/^## The (loop|method)/m.test(body)) add(file, 'missing « ## The loop »')
    if (/(^|\s)@[\w./-]+\.md/.test(body)) add(file, 'an @ link: name the skill instead')
    for (const l of links(body)) if (!existsSync(join(dir, l))) add(file, `link to « ${l} » leads nowhere`)

    // The references beside it: one level, contents past 100 lines, pointed to from the skill.
    const skillText = readFileSync(join(dir, 'SKILL.md'), 'utf8')
    const walk = (d: string, rel: string): string[] =>
      readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f), `${rel}${f}/`) : [`${rel}${f}`]))
    for (const ref of walk(dir, '').filter((f) => f.endsWith('.md') && f !== 'SKILL.md' && !f.startsWith('LICENSE'))) {
      const refFile = `skills/${name}/${ref}`
      const text = readFileSync(join(dir, ref), 'utf8')
      if (text.split('\n').length > 100 && !/^## Contents/m.test(text)) add(refFile, 'over 100 lines without « ## Contents »')
      const base = ref.split('/').pop()!
      const folder = ref.includes('/') ? `${ref.split('/')[0]}/` : null
      // A upstream.md mapping rules to an upstream (`skills/upstream.yaml`) is for the people who maintain it, never read at run time.
      const provenance = ref === 'upstream.md' && /^\|.*\bUpstream\b.*\|$/m.test(text)
      if (!provenance && !skillText.includes(base) && !(folder && skillText.includes(folder))) add(refFile, 'not pointed to from its SKILL.md: never read')
      for (const l of links(text)) if (l.endsWith('.md')) add(refFile, `points to « ${l} »: one level only`)
    }
  }

  for (const name of agents) {
    const file = `agents/${name}.md`
    const { front, body } = split(readFileSync(join(agentsDir, `${name}.md`), 'utf8'))
    if (!front) {
      add(file, 'no readable frontmatter')
      continue
    }
    if (front.name !== name) add(file, 'name is not its file')
    const d = typeof front.description === 'string' ? front.description : ''
    if (!d.startsWith('Use when')) add(file, 'description does not start with « Use when »')
    if (!front.model) add(file, 'no model: it inherits the session’s')
    for (const s of Array.isArray(front.skills) ? front.skills : []) if (!skills.includes(String(s))) add(file, `skill « ${s} » does not exist`)
    if (words(body) > 150) add(file, 'over 150 words')
  }

  // The workflows are walked with `flow`, and the brain gives the command of each one not plugged into another
  // (`@mission`): it is how the person launches them, and the map a session finds them by, Jarvis's screen or not.
  const brain = existsSync(join(skillsDir, 'brain', 'SKILL.md')) ? readFileSync(join(skillsDir, 'brain', 'SKILL.md'), 'utf8') : ''
  const workflows = skills.filter((n) => existsSync(join(skillsDir, n, 'flow.yaml')))
  // Plugged by any flow, one drawn before its skill is written included (add-project plugs foundation).
  const plugged = new Set(
    readdirSync(skillsDir)
      .filter((n) => existsSync(join(skillsDir, n, 'flow.yaml')))
      .flatMap((n) => [...readFileSync(join(skillsDir, n, 'flow.yaml'), 'utf8').matchAll(/^\s*steps:\s*([a-z][a-z-]*)\s*$/gm)].map((m) => m[1])),
  )
  // The foundation's map names every file of `.jarvis/` a skill writes or reads: one place gives the whole view.
  const foundationMap = existsSync(join(skillsDir, 'foundation', 'SKILL.md')) ? readFileSync(join(skillsDir, 'foundation', 'SKILL.md'), 'utf8') : ''
  for (const name of skills) {
    const text = readFileSync(join(skillsDir, name, 'SKILL.md'), 'utf8')
    for (const m of new Set([...text.matchAll(/\.jarvis\/([a-z0-9-]+(?:\.[a-z]+|\/))/g)].map((x) => x[1])))
      if (!foundationMap.includes(m)) add(`skills/${name}/SKILL.md`, `« .jarvis/${m} » not on the foundation's map`)
  }

  for (const name of workflows) {
    const file = `skills/${name}/SKILL.md`
    if (!readFileSync(join(skillsDir, name, 'SKILL.md'), 'utf8').includes('jarvis:flow')) add(file, 'does not walk its flow with « jarvis:flow »')
    if (!plugged.has(name) && !brain.includes(`\`@${name}\``)) add(file, 'its command not in the brain: no one launches it')
  }

  for (const name of readdirSync(skillsDir).filter((n) => existsSync(join(skillsDir, n, 'flow.yaml')))) {
    const file = `skills/${name}/flow.yaml`
    const text = readFileSync(join(skillsDir, name, 'flow.yaml'), 'utf8')
    if (!text.startsWith('# A BPMN-like process written in YAML')) add(file, 'missing its three comment lines')
    const roots = Object.keys((parse(text) ?? {}) as object)
    if (roots.length !== 1 || roots[0] !== name) add(file, 'its one root key is not its folder')
  }
  return out
}
