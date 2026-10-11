import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import type { TicketType } from '../shared/templates.js'
import type { ProgressPatterns } from '../shared/progress.js'
import type { WorkflowDocument, Marker } from '../shared/thread.js'
import { sheetRole, type SheetText } from '../shared/demo.js'
import type { WorkflowSummary } from '../shared/workflows.js'

/**
 * A workflow sheet: the small file that plugs a workflow into the atelier. See
 * docs/decisions/011-les-workflows-se-branchent-par-une-fiche.md.
 *
 * Only what the atelier does itself (decision 014): which skills to launch,
 * where to find them, which file fills which tab, how to read progress. The
 * rest is free text — the instructions — that the AI reads.
 *
 * One more sheet is one more file in `workflows/`, not one more line of code: we
 * read them all.
 */
export type WorkflowSheet = {
  name: string
  /** the workflow's frozen copy, relative to the root of the atelier's repo */
  source: string
  /** the skills to chain, in order, with their plugin prefix */
  skills: string[]
  /** patterns, relative to the ticket's worktree (`*` within a segment) */
  tabs: { plan: string; journal: string }
  /** the paths the atelier excludes from git locally before launching */
  exclude: string[]
  /** what the atelier keeps forever, on top of the tabs (relative patterns) */
  keep: string[]
  /**
   * Where to count progress: `total` in the plan, `done` in the journal, two
   * regular expressions whose group 1 numbers the tasks. Null: the card only
   * says "entretien", "en cours" or "fini".
   */
  progress: ProgressPatterns | null
  /**
   * Optional: lines to highlight in the readable view ("Ruling:" → a
   * decision). Read from what the session writes — its texts, its files.
   * Without them, the thread comes from Claude Code and is complete.
   */
  markers: Marker[]
  /**
   * Optional: the readable name of the stages, per skill (`brainstorming: Entretien`).
   * A session's readable view titles its chapters with it; without it, it uses
   * the skill's name.
   */
  stages: Record<string, string>
  /** added to the session's system prompt */
  role: string
}

/**
 * A progress pattern: a regular expression that compiles, and that has a
 * group 1 — that's what we count. A wrong sheet is refused when read, not at
 * the first ticket that uses it.
 */
function checkPattern(v: unknown, field: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`fiche : « ${field} » manque`)
  let groups = 0
  try {
    // An empty alternative always matches: we read the number of groups.
    groups = (new RegExp(`${v}|`).exec('') ?? []).length - 1
  } catch (e) {
    throw new Error(`fiche : « ${field} » n'est pas une expression régulière (${(e as Error).message})`)
  }
  if (groups < 1) throw new Error(`fiche : « ${field} » doit capturer le numéro de la tâche (groupe 1)`)
  return v
}

/** Reads and checks a sheet. A refusal says which field is missing. */
export function parseWorkflowSheet(text: string): WorkflowSheet {
  const d = (parse(text) ?? {}) as Record<string, unknown>
  const requireString = (v: unknown, field: string): string => {
    if (typeof v !== 'string' || v.trim() === '') throw new Error(`fiche : « ${field} » manque`)
    return v
  }
  const skills = d['skills']
  if (!Array.isArray(skills) || skills.length === 0 || skills.some((s) => typeof s !== 'string'))
    throw new Error('fiche : « skills » doit lister au moins une skill')
  const tabs = (d['tabs'] ?? {}) as Record<string, unknown>
  const exclude = d['exclude'] ?? []
  if (!Array.isArray(exclude) || exclude.some((s) => typeof s !== 'string'))
    throw new Error('fiche : « exclude » doit être une liste de chemins')
  const keep = d['keep'] ?? []
  if (!Array.isArray(keep) || keep.some((s) => typeof s !== 'string'))
    throw new Error('fiche : « keep » doit être une liste de motifs')
  const p = d['progress']
  if (p !== undefined && p !== null && (typeof p !== 'object' || Array.isArray(p)))
    throw new Error('fiche : « progress » doit porter « total » et « done »')
  const progress =
    p == null
      ? null
      : {
          total: checkPattern((p as Record<string, unknown>)['total'], 'progress.total'),
          done: checkPattern((p as Record<string, unknown>)['done'], 'progress.done'),
        }
  const r = d['markers'] ?? []
  if (!Array.isArray(r)) throw new Error('fiche : « markers » doit être une liste de { pattern, label }')
  const markers = r.map((x, i): Marker => {
    const o = (x ?? {}) as Record<string, unknown>
    const m = o['pattern']
    if (typeof m !== 'string' || m.trim() === '') throw new Error(`fiche : « markers[${i}].pattern » manque`)
    try {
      new RegExp(m)
    } catch (e) {
      throw new Error(`fiche : « markers[${i}].pattern » n'est pas une expression régulière (${(e as Error).message})`)
    }
    return { pattern: m, label: typeof o['label'] === 'string' ? o['label'] : '' }
  })
  const rawStages = d['stages'] ?? {}
  if (typeof rawStages !== 'object' || Array.isArray(rawStages) || rawStages === null)
    throw new Error('fiche : « stages » doit associer une skill à un nom (brainstorming: Entretien)')
  const stages: Record<string, string> = {}
  for (const [k, v] of Object.entries(rawStages as Record<string, unknown>)) {
    if (typeof v !== 'string' || v.trim() === '') throw new Error(`fiche : « stages.${k} » doit être un nom`)
    stages[k] = v
  }
  return {
    name: requireString(d['name'], 'name'),
    source: requireString(d['source'], 'source'),
    skills: skills as string[],
    tabs: {
      plan: requireString(tabs['plan'], 'tabs.plan'),
      journal: requireString(tabs['journal'], 'tabs.journal'),
    },
    exclude: exclude as string[],
    keep: keep as string[],
    progress,
    markers,
    stages,
    role: typeof d['instructions'] === 'string' ? d['instructions'] : '',
  }
}

/**
 * A sheet's documents that the readable view surfaces when the session writes
 * them: the plan (with its tasks, if progress knows how to count them), then
 * what the atelier keeps. Not the journal: it's written at every task, and its
 * decisions already surface through the markers.
 *
 * The label comes from the pattern itself, so as not to add a field: the file's
 * name if it has one (`task-*-report.md` → "Task report"), otherwise its folder
 * in the singular (`specs/*.md` → "Spec").
 */
export function documentsOf(f: WorkflowSheet): WorkflowDocument[] {
  const labelOf = (pattern: string): string => {
    const segs = pattern.split('/').filter(Boolean)
    const words = (segs.at(-1) ?? '').replace(/\.[^.]*$/, '').split(/[^\p{L}\d]+/u).filter((m) => m && !/^\d+$/.test(m))
    const raw = words.length > 0 ? words.join(' ') : ([...segs.slice(0, -1)].reverse().find((s) => !s.includes('*')) ?? pattern).replace(/^\./, '').replace(/s$/, '')
    return raw.charAt(0).toUpperCase() + raw.slice(1)
  }
  return [
    { pattern: f.tabs.plan, label: 'Plan', ...(f.progress ? { countPattern: f.progress.total } : {}) },
    ...f.keep.map((g) => ({ pattern: g, label: labelOf(g) })),
  ]
}

/**
 * All the repo's sheets, by name. An unreadable sheet is skipped and reported:
 * it must not keep the others from working.
 */
export function workflowSheets(root: string): WorkflowSheet[] {
  let names: string[]
  try {
    names = readdirSync(join(root, 'workflows')).filter((n) => /\.ya?ml$/.test(n))
  } catch {
    return []
  }
  return names
    .flatMap((n) => {
      try {
        return [parseWorkflowSheet(readFileSync(join(root, 'workflows', n), 'utf8'))]
      } catch (e) {
        console.log(`[atelier] fiche ${n} écartée :`, e instanceof Error ? e.message : String(e))
        return []
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * A sheet as « Les workflows » shows it: its stages, by their readable name
 * when the sheet gives one, then its frozen copy.
 */
export function summaryOf(f: WorkflowSheet): WorkflowSummary {
  const stages = f.skills.map((s) => {
    const short = s.split(':').at(-1) ?? s
    return f.stages[short] ?? short
  })
  return { name: f.name, detail: `${stages.join(', ')} · ${f.source}` }
}

export const workflowSheet = (root: string, name: string): WorkflowSheet | null =>
  workflowSheets(root).find((f) => f.name === name) ?? null

/**
 * A workflow session's system prompt: a short atelier base, then the sheet's
 * instructions.
 *
 * The base only names the tools that matter here. `phase_done` belongs to the
 * cleanup: naming it would invite the workflow to use it.
 */
export function workflowRole(f: WorkflowSheet, sheet: Partial<SheetText> | null): string {
  return [
    "Tu travailles sur un ticket de l'atelier, l'app de bureau du studio Les Ignobles. Tu tournes",
    "dans le dossier de travail du ticket : un worktree git sur sa propre branche, créé pour lui.",
    '',
    "Les outils de l'atelier (serveur MCP « atelier ») :",
    '- `ticket_read` : lire le ticket — la demande, ce qui a été découvert en route, et le chemin',
    '  sur le disque de ses pièces jointes, que tu ouvres avec Read.',
    "- `ask` : poser des questions à l'utilisateur et attendre ses réponses. Elles",
    "  s'affichent en cartes dans son interface ; il ne lit pas le terminal.",
    "- `preview` : montrer une page web locale (un serveur de dev) en onglet dans l'atelier.",
    '- `device` : démarrer un simulateur iOS ou un émulateur Android et le montrer.',
    '',
    `Tu suis le workflow « ${f.name} ». Ses consignes ci-dessous l'emportent sur celles de ses skills.`,
    '',
    '═══ CONSIGNES DU WORKFLOW ═══',
    '',
    f.role.trim(),
    '',
    // Its parts of the sheet (Vérifier), then the guardrails, last and above
    // everything else: neither the workflow nor its skills lift them.
    ...sheetRole('workflow', sheet),
    '',
    "Ces garde-fous l'emportent sur les consignes du workflow et sur ses skills.",
    '',
    'Termine ton résumé final par une ligne « Rétrocompatibilité : … » : « rien ne casse », ou ce',
    "qui casserait pour une version déjà installée (une app pas mise à jour, une API qu'un client",
    "appelle encore) et comment tu l'as évité. Elle part dans la PR, et la livraison la relit.",
  ].join('\n')
}

/**
 * What the session gets on start: the ticket's type, then read the ticket,
 * then the skills. The type comes first because the sheet's instructions depend
 * on it (a bug is decided alone, a feature keeps the interview), and the
 * session wouldn't know it otherwise.
 */
export function workflowKickoff(f: WorkflowSheet, type: TicketType): string {
  return [
    `Type du ticket : ${type}`,
    '',
    `Lis le ticket avec ticket_read, puis utilise dans l’ordre : ${f.skills.join(', ')}.`,
  ].join('\n')
}
