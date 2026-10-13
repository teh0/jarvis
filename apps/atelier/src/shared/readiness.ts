import { t } from './i18n/index.js'
import { MANIFEST_PARTS, parseKey, serverOf, type Decision } from './creation.js'
import { SHEET_FIELDS, SHEET_PARTS, type SheetText } from './demo.js'

/**
 * « Prêt pour un premier ticket » (.scratch/onboarding/issues/16): the init
 * is finished when a first ticket can leave and go to the end without Theo.
 * One line per prerequisite, and its state — done, to do, or optional. Read
 * from the draft and a few facts.
 */

export type ReadyState = 'done' | 'todo' | 'optional'

export type ReadyLine = {
  /** project, github, parts, manifest, sheet.<part>, mcp or mcp.<name>, figma */
  id: string
  label: string
  state: ReadyState
  /** what it is, or what remains and who does it */
  detail: string
  /** a server's token variables still to set */
  vars?: string[]
}

/** What the draft alone doesn't say. */
export type ReadyFacts = {
  /** the project is in Jarvis */
  declared: boolean
  /** its GitHub repo, `owner/repo`; null when it has none (yet) */
  github: string | null
  /** the sheet the project already has in Jarvis; null when none */
  sheet: Partial<SheetText> | null
  /** whether each token variable is set: presence only, never the value */
  env: Record<string, boolean>
}

export function readyLines(decisions: Decision[], facts: ReadyFacts): ReadyLine[] {
  const at = (key: string): Decision | undefined => decisions.find((x) => x.key === key)
  const of = (kind: string): Decision[] => decisions.filter((x) => parseKey(x.key)?.kind === kind)
  const line = (id: string, label: string, state: ReadyState, detail: string): ReadyLine => ({ id, label, state, detail })
  const out: ReadyLine[] = []

  out.push(
    facts.declared
      ? line('project', t('ready.project'), 'done', t('ready.projectDone'))
      : line('project', t('ready.project'), 'todo', t('ready.projectCreate')),
  )

  const name = at('project.name')?.value ?? ''
  const org = at('project.org')?.value ?? ''
  out.push(
    facts.github
      ? line('github', t('ready.github'), 'done', facts.github)
      : line('github', t('ready.github'), 'todo', t('ready.githubCreate', { repo: `${org || '…'}/${name || '…'}` })),
  )

  const parts = of('part')
  out.push(
    parts.length > 0
      ? line('parts', t('ready.parts'), 'done', parts.map((x) => x.value).join(', '))
      : line('parts', t('ready.parts'), 'todo', t('ready.partsNone')),
  )

  const missing = MANIFEST_PARTS.filter((m) => !at(`manifest.${m}`)?.value.trim())
  out.push(
    missing.length === 0
      ? line('manifest', t('ready.manifest'), 'done', t('ready.manifestDone'))
      : line('manifest', t('ready.manifest'), 'todo', t('ready.manifestMissing', { parts: missing.map((m) => t(`creation.field.${m}`)).join(', ') })),
  )

  for (const p of SHEET_PARTS) {
    const label = t('ready.sheet', { part: SHEET_FIELDS.find((f) => f.id === p)?.name ?? p })
    const proposal = at(`sheet.${p}`)
    const inSheet = !!facts.sheet?.[p]?.trim()
    if (proposal?.state === 'kept') out.push(line(`sheet.${p}`, label, 'done', t('ready.sheetAccepted')))
    else if (proposal) out.push(line(`sheet.${p}`, label, 'todo', t('ready.sheetToAccept')))
    else if (inSheet) out.push(line(`sheet.${p}`, label, 'done', t('ready.sheetInJarvis')))
    else out.push(line(`sheet.${p}`, label, 'todo', t('ready.sheetNone')))
  }

  const servers = decisions.flatMap((x) => serverOf(x) ?? [])
  if (servers.length === 0) out.push(line('mcp', t('ready.mcp'), 'optional', t('ready.mcpNone')))
  for (const s of servers) {
    const toSet = s.vars.filter((v) => !facts.env[v])
    out.push(
      toSet.length > 0
        ? { ...line(`mcp.${s.name}`, t('ready.server', { name: s.name }), 'todo', t('ready.tokensToSet', { vars: toSet.join(', ') })), vars: toSet }
        : line(`mcp.${s.name}`, t('ready.server', { name: s.name }), 'done', s.vars.length > 0 ? t('ready.tokensSet') : t('ready.noToken')),
    )
  }

  const figma = of('figma')
  const links = figma.filter((x) => x.key !== 'figma.none')
  out.push(
    links.length > 0
      ? line('figma', t('ready.figma'), 'done', t('creation.ready.figmaLinked', { count: links.length }))
      : figma.length > 0
        ? line('figma', t('ready.figma'), 'done', t('creation.ready.figmaNone'))
        : line('figma', t('ready.figma'), 'optional', t('ready.figmaUnasked')),
  )
  return out
}

/**
 * The AI's part is written: the sub-projects, the four parts of the manifest,
 * a proposal for each part of the sheet. What remains is yours — the screen
 * says it's finished (langage.md: « Fini », Linear's `complete`).
 */
export function aiDone(lines: ReadyLine[]): boolean {
  const at = (id: string): ReadyLine | undefined => lines.find((l) => l.id === id)
  const sheetProposed = lines
    .filter((l) => l.id.startsWith('sheet.'))
    .every((l) => l.state === 'done' || l.detail === t('ready.sheetToAccept'))
  return at('parts')?.state === 'done' && at('manifest')?.state === 'done' && sheetProposed
}
